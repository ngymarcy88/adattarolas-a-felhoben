import { parseApiBaseUrl } from './health';

export interface StorageUsage {
  usedStorageBytes: number;
  reservedStorageBytes: number;
  storageLimitBytes: number;
  availableStorageBytes: number;
}
export interface ShareDetails {
  originalName: string;
  sizeBytes: number;
  expiresAt: string;
}
export interface TrashFile {
  id: string;
  originalName: string;
  sizeBytes: number;
  purgeAfter: string;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const tokenFormat = /^[A-Za-z0-9_-]{43}$/;
function bytes(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function instant(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}
export class FileLifecycleError extends Error {
  constructor(readonly status: number) {
    super(
      status === 401
        ? 'A munkamenet lejárt. Jelentkezz be újra.'
        : status === 404
          ? 'A fájl vagy a megosztási link már nem elérhető.'
          : status === 409
            ? 'A művelet a fájl jelenlegi állapotában nem végezhető el. Frissítsd a listát.'
            : status === 429
              ? 'Túl sok kérés. Várj egy kicsit, majd próbáld újra.'
              : 'A művelet most nem sikerült. Próbáld újra.',
    );
  }
}

export function createFileLifecycleClient(baseUrl: string | undefined, frontendOrigin = () => window.location.origin) {
  async function request(path: string, signal: AbortSignal, method = 'GET', body?: unknown, publicRequest = false) {
    const timeout = AbortSignal.timeout(10_000);
    try {
      const response = await fetch(parseApiBaseUrl(baseUrl) + path, {
        method,
        credentials: publicRequest ? 'omit' : 'include',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([signal, timeout]),
        headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok) throw new FileLifecycleError(response.status);
      return (await response.json()) as Record<string, unknown>;
    } catch (error) {
      if (error instanceof FileLifecycleError) throw error;
      throw new FileLifecycleError(503);
    }
  }
  function sharePath(token: string) {
    if (token.length !== 43 || !tokenFormat.test(token)) throw new FileLifecycleError(404);
    return '/shares/' + token;
  }
  function filePath(id: string) {
    if (!uuid.test(id) || id.length !== 36) throw new FileLifecycleError(404);
    return '/files/' + id;
  }
  return {
    async usage(signal: AbortSignal): Promise<StorageUsage> {
      const { usedStorageBytes, reservedStorageBytes, storageLimitBytes, availableStorageBytes } = await request(
        '/storage/usage',
        signal,
      );
      if (
        !bytes(usedStorageBytes) ||
        !bytes(reservedStorageBytes) ||
        !bytes(storageLimitBytes) ||
        !bytes(availableStorageBytes)
      )
        throw new FileLifecycleError(503);
      return { usedStorageBytes, reservedStorageBytes, storageLimitBytes, availableStorageBytes };
    },
    async trash(
      cursor: string | null,
      signal: AbortSignal,
    ): Promise<{ items: TrashFile[]; nextCursor: string | null }> {
      const result = await request('/files/trash' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), signal);
      const { nextCursor } = result;
      if (
        !Array.isArray(result.items) ||
        (nextCursor !== null && (typeof nextCursor !== 'string' || !/^[A-Za-z0-9_-]{1,512}$/.test(nextCursor)))
      ) {
        throw new FileLifecycleError(503);
      }
      const items = result.items.map((row: Record<string, unknown>) => {
        if (
          !row ||
          row.status !== 'SOFT_DELETED' ||
          typeof row.id !== 'string' ||
          row.id.length !== 36 ||
          !uuid.test(row.id) ||
          typeof row.originalName !== 'string' ||
          !bytes(row.sizeBytes) ||
          !instant(row.purgeAfter)
        )
          throw new FileLifecycleError(503);
        const { id, originalName, sizeBytes, purgeAfter } = row;
        return { id, originalName, sizeBytes, purgeAfter };
      });
      return { items, nextCursor };
    },
    async trashFile(id: string, signal: AbortSignal) {
      await request(filePath(id), signal, 'DELETE');
    },
    async restore(id: string, signal: AbortSignal) {
      await request(filePath(id) + '/restore', signal, 'POST');
    },
    async createShare(id: string, expiresAt: string, signal: AbortSignal) {
      const result = await request(filePath(id) + '/share-links', signal, 'POST', { expiresAt });
      if (typeof result.shareUrl !== 'string' || !instant(result.expiresAt)) throw new FileLifecycleError(503);
      const url = new URL(result.shareUrl);
      if (
        url.origin !== frontendOrigin() ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        !/^\/share\/[A-Za-z0-9_-]{43}$/.test(url.pathname)
      )
        throw new FileLifecycleError(503);
      return { shareUrl: url.href, expiresAt: result.expiresAt };
    },
    async shareDetails(token: string, signal: AbortSignal): Promise<ShareDetails> {
      const { originalName, sizeBytes, expiresAt } = await request(
        sharePath(token) + '/details',
        signal,
        'GET',
        undefined,
        true,
      );
      if (typeof originalName !== 'string' || !originalName.trim() || !bytes(sizeBytes) || !instant(expiresAt))
        throw new FileLifecycleError(503);
      if (Date.parse(expiresAt) <= Date.now()) throw new FileLifecycleError(404);
      return { originalName, sizeBytes, expiresAt };
    },
    async redeem(token: string, signal: AbortSignal) {
      const result = await request(sharePath(token), signal, 'GET', undefined, true);
      if (typeof result.url !== 'string' || !instant(result.expiresAt) || Date.parse(result.expiresAt) <= Date.now())
        throw new FileLifecycleError(503);
      const url = new URL(result.url);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.hash ||
        url.origin === frontendOrigin()
      )
        throw new FileLifecycleError(503);
      return { url: url.href, expiresAt: result.expiresAt };
    },
  };
}
export const fileLifecycleClient = createFileLifecycleClient(import.meta.env.VITE_API_BASE_URL);
