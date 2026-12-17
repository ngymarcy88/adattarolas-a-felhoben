import { computed, reactive } from 'vue';
import {
  multipartClient,
  type MultipartClient,
  type ImportItem,
  type ImportSession,
  type Transfer,
} from '../api/multipart';
import { UploadRequestError } from '../api/uploads';
import { prepareImportFile } from './image-format';
import { validateImage } from './batch';
import { transferWithUppy, type TransferDriver } from './uppy-transfer';
import { transferWithTus } from './tus-transfer';
export type MultipartStatus =
  | 'queued'
  | 'waiting-capacity'
  | 'waiting-rate-limit'
  | 'hashing'
  | 'initializing'
  | 'uploading'
  | 'confirming'
  | 'success'
  | 'error'
  | 'rejected'
  | 'paused'
  | 'needs-file'
  | 'cancelled';
export interface MultipartRow {
  id: string;
  name: string;
  size: number;
  mime: string;
  status: MultipartStatus;
  progress: number;
  error: string;
  notice: string;
  retryAt: number;
  transfer?: Transfer;
  fileId?: string;
}
interface Context {
  file?: File;
  hash?: string;
  prepared?: boolean;
  rateLimitRetries?: number;
  key: string;
}
interface Options {
  driver?: TransferDriver;
  tusDriver?: TransferDriver;
  hash?: (file: File) => Promise<string>;
  readGapMs?: number;
  newId?: () => string;
}
const terminal = new Set(['REJECTED', 'CANCELLED', 'EXPIRED']);
const MAX_RATE_LIMIT_RETRIES = 5;
const MIN_CAPACITY_RETRY_MS = 5000;
const closedMessage = (transfer: Transfer) =>
  transfer.reservationState === 'RELEASED'
    ? 'A feltöltés lezárult, a tárhelyfoglalás felszabadult.'
    : 'A feltöltés lezárult. A tárhelyfoglalás igazolt takarításig megmaradhat.';
const safeError = (e: unknown) => (e instanceof UploadRequestError ? e : new UploadRequestError('UNAVAILABLE'));
export async function hashImage(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Durable identity lives on the backend. This state contains no persisted capabilities or file bytes. */
export function createMultipartBatch(client: MultipartClient = multipartClient, options: Options = {}) {
  const key = options.newId ?? (() => crypto.randomUUID() as string),
    driver = options.driver ?? transferWithUppy,
    hash = options.hash ?? hashImage;
  const state = reactive({
    rows: [] as MultipartRow[],
    imports: [] as ImportSession[],
    importId: '',
    importsCursor: null as string | null,
    loading: false,
    cooldownUntil: 0,
    loadError: '',
    selectionError: '',
    authRequired: false,
    running: 0,
    completionVersion: 0,
  });
  const contexts = new Map<string, Context>(),
    active = new Map<string, AbortController>();
  let disposed = false,
    importKey = key(),
    createPromise: Promise<string> | undefined,
    discovery: AbortController | undefined;
  let readTail: Promise<unknown> = Promise.resolve(),
    lastRead = 0;
  let workTimer: ReturnType<typeof setTimeout> | undefined;
  let capacityRetryAt = 0;
  let capacityProbe: string | undefined;
  const summary = computed(() => ({
    total: state.rows.length,
    success: state.rows.filter((r) => r.status === 'success').length,
    failed: state.rows.filter((r) => r.status === 'error').length,
    rejected: state.rows.filter((r) => r.status === 'rejected').length,
    cancelled: state.rows.filter((r) => r.status === 'cancelled').length,
  }));
  const busy = computed(() => state.running > 0);
  function alive(signal: AbortSignal) {
    if (disposed || signal.aborted) throw new UploadRequestError('UNAVAILABLE');
  }
  function error(e: unknown) {
    const v = safeError(e);
    if (v.code === 'RATE_LIMITED')
      state.cooldownUntil = Math.max(state.cooldownUntil, Date.now() + Math.max(1000, v.retryAfterMs));
    if (v.code === 'AUTH_REQUIRED') {
      state.authRequired = true;
      for (const c of active.values()) c.abort();
    }
    return v;
  }
  // Serialize all transfer status/resume reads independently of staging admission.
  async function read<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
    const previous = readTail;
    let release!: () => void;
    readTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous.catch(() => {});
    try {
      alive(signal);
      const delay = Math.max(0, lastRead + (options.readGapMs ?? 2000) - Date.now());
      if (delay)
        await new Promise<void>((resolve, reject) => {
          const abort = () => {
            clearTimeout(timer);
            reject(new UploadRequestError('UNAVAILABLE'));
          };
          const timer = setTimeout(() => {
            signal.removeEventListener('abort', abort);
            resolve();
          }, delay);
          signal.addEventListener('abort', abort, { once: true });
        });
      alive(signal);
      lastRead = Date.now();
      return await fn();
    } finally {
      release();
    }
  }
  function receive(row: MultipartRow, t: Transfer) {
    if (row.transfer && row.transfer.id !== t.id) throw new UploadRequestError('UNAVAILABLE');
    row.transfer = t;
    row.progress = Math.floor((t.completedBytes / row.size) * 100);
  }
  async function ensureImport(signal: AbortSignal) {
    if (state.importId) return state.importId;
    if (!createPromise)
      createPromise = client
        .createImport(importKey, signal)
        .then((i) => {
          alive(signal);
          state.importId = i.id;
          state.imports.unshift(i);
          return i.id;
        })
        .finally(() => {
          createPromise = undefined;
        });
    return createPromise;
  }
  function updateAcceptedCount(importId: string, count: number) {
    const entry = state.imports.find((item) => item.id === importId);
    if (entry) entry.acceptedFileCount = Math.max(entry.acceptedFileCount, count);
  }
  function completed(row: MultipartRow) {
    row.status = 'success';
    row.progress = 100;
    row.error = '';
    state.completionVersion++;
    const c = contexts.get(row.id);
    if (c) {
      c.file = undefined;
      c.hash = undefined;
    }
  }
  async function finish(row: MultipartRow, signal: AbortSignal) {
    row.status = 'confirming';
    const result = await client.confirm(row.fileId!, signal);
    alive(signal);
    if (result.file) {
      if (result.file.id !== row.fileId || result.file.sizeBytes !== row.size || result.file.mimeType !== row.mime)
        throw new UploadRequestError('UNAVAILABLE');
      completed(row);
      return;
    }
    if (result.transfer) receive(row, result.transfer);
    throw new UploadRequestError('UPLOAD_NOT_READY', Math.max(2000, result.retryAfterMs));
  }
  async function finishReceived(row: MultipartRow, t: Transfer, signal: AbortSignal) {
    if (terminal.has(t.state))
      throw new UploadRequestError(
        t.state === 'EXPIRED'
          ? 'UPLOAD_EXPIRED'
          : t.state === 'CANCELLED'
            ? 'UPLOAD_CANCELLED'
            : 'UPLOAD_VALIDATION_FAILED',
      );
    if (['STORED', 'CONFIRMING', 'SUCCEEDED'].includes(t.state)) {
      await finish(row, signal);
      return true;
    }
    if (
      ['SEALING', 'COMPLETING', 'COMPLETE_UNKNOWN'].includes(t.state) ||
      (t.state === 'OPEN' && t.completedBytes === row.size)
    ) {
      row.status = 'confirming';
      const result = await client.complete(t.id, signal);
      alive(signal);
      receive(row, result.transfer);
      if (result.pending) throw new UploadRequestError('UPLOAD_NOT_READY', Math.max(2000, result.retryAfterMs));
      await finish(row, signal);
      return true;
    }
    return false;
  }
  async function run(row: MultipartRow, signal: AbortSignal) {
    const ctx = contexts.get(row.id)!;
    row.error = '';
    if (!row.transfer) {
      if (!ctx.file) {
        row.status = 'needs-file';
        row.error = 'Válaszd ki újra az eredeti helyi fájlt a folytatáshoz.';
        return;
      }
      row.status = 'hashing';
      const invalid = validateImage(ctx.file);
      if (invalid) throw new UploadRequestError('VALIDATION_ERROR');
      if (!ctx.prepared) {
        const p = await prepareImportFile(ctx.file);
        alive(signal);
        ctx.file = p.file;
        ctx.prepared = true;
        row.notice = p.notice;
        row.name = p.file.name;
        row.mime = p.file.type;
      }
      ctx.hash ??= await hash(ctx.file);
      alive(signal);
      const imported = await ensureImport(signal);
      alive(signal);
      row.status = 'initializing';
      const item = await client.initiate(
        imported,
        {
          clientFileId: row.id,
          originalName: row.name,
          mimeType: row.mime,
          sizeBytes: row.size,
          contentSha256: ctx.hash,
        },
        ctx.key,
        signal,
      );
      alive(signal);
      row.fileId = item.fileId;
      receive(row, item.transfer);
      updateAcceptedCount(imported, new Set(state.rows.flatMap((entry) => (entry.fileId ? [entry.fileId] : []))).size);
      if (capacityProbe === row.id) {
        capacityProbe = undefined;
        pump();
      }
    }
    let t = await read(signal, () => client.status(row.transfer!.id, signal));
    alive(signal);
    receive(row, t);
    if (await finishReceived(row, t, signal)) return;
    if (!ctx.file) {
      row.status = 'needs-file';
      row.error = 'Válaszd ki újra az eredeti helyi fájlt a folytatáshoz.';
      return;
    }
    row.status = 'hashing';
    if (!ctx.hash) {
      const p = await prepareImportFile(ctx.file, row.mime);
      alive(signal);
      if (p.file.type !== row.mime) throw new UploadRequestError('TRANSFER_SOURCE_MISMATCH');
      ctx.file = p.file;
      ctx.hash = await hash(ctx.file);
      alive(signal);
    }
    if (t.state === 'CREATING' || t.state === 'CREATE_UNKNOWN') {
      const item = await client.initiate(
        state.importId,
        {
          clientFileId: row.id,
          originalName: row.name,
          mimeType: row.mime,
          sizeBytes: row.size,
          contentSha256: ctx.hash,
        },
        ctx.key,
        signal,
      );
      alive(signal);
      receive(row, item.transfer);
      t = item.transfer;
    }
    if (t.state !== 'OPEN') throw new UploadRequestError('UPLOAD_NOT_READY', 2000);
    t = await read(signal, () => client.resume(t.id, { sizeBytes: row.size, contentSha256: ctx.hash! }, signal));
    alive(signal);
    receive(row, t);
    if (t.tusStaged) {
      await client.prepareTus(t.id, signal);
      alive(signal);
    }
    row.status = 'uploading';
    const upload = t.tusStaged ? (options.tusDriver ?? transferWithTus) : driver;
    try {
      await upload(ctx.file, t, signal, (bytes) => {
        if (!disposed && !signal.aborted)
          row.progress = Math.min(100, Math.max(0, Math.floor((bytes / row.size) * 100)));
      });
    } catch (cause) {
      // Uppy Companion discards the HTTP status and Retry-After on failed requests.
      if (t.tusStaged || safeError(cause).code !== 'UNAVAILABLE') throw cause;
      const observed = await read(signal, () => client.status(t.id, signal));
      alive(signal);
      receive(row, observed);
      if (await finishReceived(row, observed, signal)) return;
      throw cause;
    }
    alive(signal);
    if (t.tusStaged) {
      row.status = 'confirming';
      const result = await client.complete(t.id, signal, true);
      alive(signal);
      receive(row, result.transfer);
      if (result.pending) throw new UploadRequestError('UPLOAD_NOT_READY', Math.max(2000, result.retryAfterMs));
    }
    await finish(row, signal);
  }
  function scheduleWork() {
    clearTimeout(workTimer);
    if (disposed || state.authRequired || state.loading || state.running >= 2) return;
    const rateLimited = state.rows.some((row) => row.status === 'waiting-rate-limit' && !active.has(row.id));
    const atCapacity =
      !capacityProbe && state.rows.some((row) => row.status === 'waiting-capacity' && !active.has(row.id));
    if (!rateLimited && !atCapacity) return;
    const retryAt = rateLimited ? state.cooldownUntil : Math.max(capacityRetryAt, state.cooldownUntil);
    workTimer = setTimeout(pump, Math.min(Math.max(0, retryAt - Date.now()), 2_147_483_647));
  }
  function pump() {
    clearTimeout(workTimer);
    if (disposed || state.authRequired || state.loading) return;
    if (state.cooldownUntil > Date.now()) {
      for (const row of state.rows) {
        if (row.status === 'queued') row.status = 'waiting-rate-limit';
      }
      scheduleWork();
      return;
    }
    while (state.running < 2) {
      const waiting =
        !capacityProbe && capacityRetryAt <= Date.now()
          ? state.rows.find((row) => row.status === 'waiting-capacity' && !active.has(row.id))
          : undefined;
      const row =
        waiting ??
        state.rows.find((row) => row.status === 'waiting-rate-limit' && !active.has(row.id)) ??
        state.rows.find((row) => row.status === 'queued');
      if (!row) break;
      if (waiting) capacityProbe = row.id;
      const c = new AbortController();
      active.set(row.id, c);
      state.running++;
      row.status = 'initializing';
      void run(row, c.signal)
        .catch(async (e) => {
          if (disposed) return;
          if (c.signal.aborted) {
            row.status = 'paused';
            return;
          }
          let v = safeError(e);
          if (v.code === 'UNAVAILABLE' && row.transfer) {
            try {
              await read(c.signal, () => client.status(row.transfer!.id, c.signal));
            } catch (check) {
              if (check instanceof UploadRequestError && check.code === 'AUTH_REQUIRED') v = check;
            }
          }
          if (disposed) return;
          if (c.signal.aborted) {
            row.status = 'paused';
            return;
          }
          v = error(v);
          if (v.code === 'TUS_STAGING_FULL' && !row.transfer) {
            capacityRetryAt = Math.max(capacityRetryAt, Date.now() + Math.max(MIN_CAPACITY_RETRY_MS, v.retryAfterMs));
            row.status = 'waiting-capacity';
            return;
          }
          if (v.code === 'RATE_LIMITED') {
            const context = contexts.get(row.id)!;
            const attempts = context.rateLimitRetries ?? 0;
            if (attempts < MAX_RATE_LIMIT_RETRIES) {
              context.rateLimitRetries = attempts + 1;
              row.status = 'waiting-rate-limit';
              return;
            }
          }
          row.status = 'error';
          row.error = v.message;
          row.retryAt = v.retryAfterMs > 0 ? Date.now() + v.retryAfterMs : 0;
        })
        .finally(() => {
          active.delete(row.id);
          state.running--;
          if (capacityProbe === row.id) capacityProbe = undefined;
          if (!disposed) pump();
        });
    }
    scheduleWork();
  }
  function add(files: File[]) {
    if (disposed || state.authRequired || state.loading || state.running) return;
    state.selectionError = '';
    if (files.length > 20 || state.rows.length + files.length > 50) {
      state.selectionError = 'Egyszerre legfeljebb 20 kép választható, importonként legfeljebb 50.';
      return;
    }
    for (const file of files) {
      const message = validateImage(file);
      const id = key();
      state.rows.push({
        id,
        name: file.name,
        size: file.size,
        mime: file.type,
        status: message ? 'rejected' : 'queued',
        progress: 0,
        error: message,
        notice: '',
        retryAt: 0,
      });
      if (!message) contexts.set(id, { file, key: key() });
    }
  }
  function start() {
    if (state.loading || state.running || disposed || state.authRequired) return;
    pump();
  }
  function pause(id: string) {
    const r = state.rows.find((r) => r.id === id);
    if (!r || r.status === 'success') return;
    const c = active.get(id);
    if (c) c.abort();
    else if (r.status === 'queued' || r.status === 'waiting-capacity' || r.status === 'waiting-rate-limit') {
      r.status = 'paused';
      scheduleWork();
    }
  }
  function pauseAll() {
    for (const r of state.rows) pause(r.id);
  }
  function retry(id: string) {
    const r = state.rows.find((r) => r.id === id);
    if (
      !r ||
      disposed ||
      state.authRequired ||
      active.has(id) ||
      r.status === 'success' ||
      r.status === 'rejected' ||
      r.status === 'cancelled' ||
      r.retryAt > Date.now()
    )
      return;
    const context = contexts.get(id);
    if (context) context.rateLimitRetries = 0;
    r.status = 'queued';
    r.error = '';
    pump();
  }
  function attach(id: string, file: File) {
    const r = state.rows.find((r) => r.id === id),
      c = contexts.get(id);
    if (!r || !c || active.has(id) || state.loading || r.status === 'success') return;
    const message = validateImage(file);
    if (message || file.size !== r.size) {
      c.file = undefined;
      c.hash = undefined;
      r.status = 'needs-file';
      r.error = message || 'A kiválasztott fájl mérete eltér az eredetitől.';
      return;
    }
    c.file = file;
    c.hash = undefined;
    c.prepared = false;
    r.error = '';
    r.status = 'paused';
  }
  async function discover(more = false) {
    if (disposed || state.running || state.loading) return;
    discovery?.abort();
    const c = (discovery = new AbortController());
    state.loading = true;
    state.loadError = '';
    try {
      const page = await client.listImports(more ? state.importsCursor : null, c.signal);
      alive(c.signal);
      const map = new Map((more ? state.imports : []).map((i) => [i.id, i]));
      for (const i of page.items) map.set(i.id, i);
      state.imports = [...map.values()];
      state.importsCursor = page.nextCursor;
    } catch (e) {
      if (!disposed && !c.signal.aborted) state.loadError = error(e).message;
    } finally {
      if (!disposed) {
        state.loading = false;
        scheduleWork();
      }
    }
  }
  async function open(importId: string) {
    if (disposed || state.running || state.loading) return;
    discovery?.abort();
    const c = (discovery = new AbortController());
    state.loading = true;
    state.loadError = '';
    try {
      let cursor: string | null = null;
      const items: ImportItem[] = [];
      const cursors = new Set<string>();
      for (let i = 0; i < 3; i++) {
        const page = await client.getImport(importId, cursor, c.signal);
        alive(c.signal);
        items.push(...page.items);
        cursor = page.nextCursor;
        if (!cursor) break;
        if (cursors.has(cursor)) throw new UploadRequestError('UNAVAILABLE');
        cursors.add(cursor);
      }
      if (
        cursor ||
        items.length > 50 ||
        new Set(items.map((i) => i.clientFileId)).size !== items.length ||
        new Set(items.map((i) => i.fileId)).size !== items.length
      )
        throw new UploadRequestError('UNAVAILABLE');
      contexts.clear();
      state.rows = [];
      state.importId = importId;
      for (const item of items) {
        const t = item.transfer;
        state.rows.push({
          id: item.clientFileId,
          name: item.originalName,
          size: item.sizeBytes,
          mime: item.mimeType,
          status: t.state === 'SUCCEEDED' ? 'success' : terminal.has(t.state) ? 'cancelled' : 'needs-file',
          progress: Math.floor((t.completedBytes / item.sizeBytes) * 100),
          error: '',
          notice: terminal.has(t.state) ? closedMessage(t) : '',
          retryAt: 0,
          transfer: t,
          fileId: item.fileId,
        });
        contexts.set(item.clientFileId, { key: key() });
      }
      updateAcceptedCount(importId, items.length);
    } catch (e) {
      if (!disposed && !c.signal.aborted) state.loadError = error(e).message;
    } finally {
      if (!disposed) {
        state.loading = false;
        scheduleWork();
      }
    }
  }
  function fresh() {
    if (state.running || state.loading) return;
    clearTimeout(workTimer);
    contexts.clear();
    state.rows = [];
    state.importId = '';
    importKey = key();
    state.selectionError = '';
  }
  async function cancel(id: string) {
    const row = state.rows.find((r) => r.id === id);
    if (!row || active.has(id) || state.running >= 2 || row.status === 'success' || disposed) return;
    if (!row.transfer) {
      row.status = 'cancelled';
      contexts.delete(id);
      return;
    }
    const c = new AbortController();
    active.set(id, c);
    state.running++;
    try {
      const t = await client.cancel(row.transfer.id, c.signal);
      alive(c.signal);
      receive(row, t);
      row.status = 'cancelled';
      row.error = '';
      row.notice = closedMessage(t);
      contexts.delete(id);
    } catch (e) {
      if (!disposed) {
        row.status = 'error';
        row.error = error(e).message;
      }
    } finally {
      active.delete(id);
      state.running--;
      scheduleWork();
    }
  }
  function dispose() {
    disposed = true;
    clearTimeout(workTimer);
    discovery?.abort();
    for (const c of active.values()) c.abort();
    contexts.clear();
  }
  return { state, summary, busy, add, start, pause, pauseAll, retry, attach, discover, open, fresh, cancel, dispose };
}
