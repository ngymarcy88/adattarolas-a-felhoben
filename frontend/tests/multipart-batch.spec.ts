import { afterEach, expect, it, vi } from 'vitest';
import { fixture, id, image, imported, item, transfer, settled } from './helpers/multipart-fixture';
import { UploadRequestError } from '../src/api/uploads';
import { hashImage } from '../src/upload/multipart-batch';
afterEach(() => vi.useRealTimers());
it('keeps independent work moving and retries only one pending admission after Retry-After', async () => {
  vi.useFakeTimers();
  const f = fixture();
  const admit = f.client.initiate.getMockImplementation()!;
  let release: (() => void) | undefined;
  const full = new UploadRequestError('TUS_STAGING_FULL', 7000);
  f.client.initiate
    .mockRejectedValueOnce(full)
    .mockRejectedValueOnce(full)
    .mockImplementationOnce(admit)
    .mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          release = () => resolve(admit(...args));
        }),
    );
  f.batch.add([image(), image(), image()]);
  f.batch.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.batch.state.rows.map((row) => row.status)).toEqual(['waiting-capacity', 'waiting-capacity', 'success']);
  expect(f.batch.state.running).toBe(0);
  const initial = f.client.initiate.mock.calls.slice(0, 2).map((args) => args.slice(0, 3));

  await vi.advanceTimersByTimeAsync(6999);
  expect(f.client.initiate).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1);
  expect(f.client.initiate).toHaveBeenCalledTimes(4);
  expect(f.client.initiate.mock.calls[3].slice(0, 3)).toEqual(initial[0]);
  await vi.advanceTimersByTimeAsync(7000);
  expect(f.client.initiate).toHaveBeenCalledTimes(4);
  release!();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.client.initiate.mock.calls[4].slice(0, 3)).toEqual(initial[1]);
  expect(f.batch.summary.value.success).toBe(3);
  expect(f.client.createImport).toHaveBeenCalledTimes(1);
  expect(f.hash).toHaveBeenCalledTimes(3);
  f.batch.dispose();
});
it('stops scheduling staging admission on pause and disposal', async () => {
  vi.useFakeTimers();
  const f = fixture();
  f.client.initiate.mockRejectedValue(new UploadRequestError('TUS_STAGING_FULL', 5000));
  f.batch.add([image(), image()]);
  f.batch.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.batch.state.rows.every((row) => row.status === 'waiting-capacity')).toBe(true);
  f.batch.pause(f.batch.state.rows[0].id);
  expect(f.batch.state.rows[0].status).toBe('paused');
  f.batch.dispose();
  await vi.advanceTimersByTimeAsync(30000);
  expect(f.client.initiate).toHaveBeenCalledTimes(2);
});
it('restores the staged transfer, checks the selected content and publishes through tus before confirm', async () => {
  const f = fixture(),
    staged = transfer({ tusStaged: true });
  f.client.getImport.mockResolvedValue({ import: {} as never, items: [item({ transfer: staged })], nextCursor: null });
  f.client.status.mockResolvedValue(staged);
  f.client.resume.mockResolvedValue(staged);
  f.client.resume.mockRejectedValueOnce(new UploadRequestError('TRANSFER_SOURCE_MISMATCH'));
  await f.batch.open(id(99));
  f.batch.attach(id(50), image());
  f.batch.retry(id(50));
  await settled(f);
  expect(f.client.prepareTus).not.toHaveBeenCalled();
  f.batch.attach(id(50), image());
  f.batch.retry(id(50));
  await settled(f);
  expect(f.client.prepareTus).toHaveBeenCalledWith(staged.id, expect.any(AbortSignal));
  expect(f.tusDriver).toHaveBeenCalledWith(expect.any(File), staged, expect.any(AbortSignal), expect.any(Function));
  expect(f.client.complete).toHaveBeenCalledWith(staged.id, expect.any(AbortSignal), true);
  expect(f.client.complete.mock.invocationCallOrder[0]).toBeLessThan(f.client.confirm.mock.invocationCallOrder[0]);
  expect(f.driver).not.toHaveBeenCalled();
  expect(f.client.initiate).not.toHaveBeenCalled();
  expect(f.batch.summary.value.success).toBe(1);
  f.batch.dispose();
});
it('hashes actual bytes rather than name or modification time', async () => {
  const a = image();
  expect(await hashImage(a)).toMatch(/^[a-f0-9]{64}$/);
  expect(await hashImage(new File([a], 'renamed.png'))).toBe(await hashImage(a));
  expect(await hashImage(new File(['other'], 'image.png'))).not.toBe(await hashImage(a));
});
it.each([
  { mode: 'S3', staged: false },
  { mode: 'tus', staged: true },
])('notifies each confirmed $mode file while other files are still running', async ({ staged }) => {
  const f = fixture(staged);
  const releases: (() => void)[] = [];
  let running = 0,
    max = 0;
  f.client.createImport.mockResolvedValue({ ...imported(), acceptedFileCount: 0 });
  const driver = staged ? f.tusDriver : f.driver;
  driver.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        running++;
        max = Math.max(max, running);
        releases.push(() => {
          running--;
          resolve();
        });
      }),
  );
  f.batch.add([image(), image(), image()]);
  f.batch.start();
  await vi.waitFor(() => expect(releases).toHaveLength(2));
  expect(f.client.createImport).toHaveBeenCalledTimes(1);
  expect(f.batch.state.completionVersion).toBe(0);
  expect(f.batch.state.imports[0].acceptedFileCount).toBe(2);
  releases[0]();
  await vi.waitFor(() => expect(releases).toHaveLength(3));
  expect(f.batch.state.completionVersion).toBe(1);
  expect(f.batch.state.imports[0].acceptedFileCount).toBe(3);
  releases[1]();
  releases[2]();
  await settled(f);
  expect(max).toBe(2);
  expect(f.batch.summary.value.success).toBe(3);
  expect(f.batch.state.completionVersion).toBe(3);
  f.batch.dispose();
});
it('keeps one file failure isolated and notifies the partial ACTIVE success once', async () => {
  const f = fixture();
  f.client.confirm.mockRejectedValueOnce(new UploadRequestError('UPLOAD_VALIDATION_FAILED'));
  f.batch.add([image(), image()]);
  f.batch.start();
  await settled(f);
  expect(f.batch.summary.value).toMatchObject({ success: 1, failed: 1 });
  expect(f.batch.state.completionVersion).toBe(1);
  f.batch.dispose();
});
it('does not treat pending confirm or successful binary upload as ACTIVE', async () => {
  const f = fixture();
  f.client.confirm.mockResolvedValue({
    file: null,
    transfer: transfer({ state: 'CONFIRMING' }),
    retryAfterMs: 2000,
  } as never);
  f.batch.add([image()]);
  f.batch.start();
  await settled(f);
  expect(f.driver).toHaveBeenCalledTimes(1);
  expect(f.batch.state.completionVersion).toBe(0);
  expect(f.batch.state.rows[0].status).toBe('error');
  f.batch.dispose();
});
it('retains stable init identity after response loss and never starts a replacement import', async () => {
  const f = fixture();
  f.client.initiate.mockRejectedValueOnce(new UploadRequestError('UNAVAILABLE'));
  f.batch.add([image()]);
  f.batch.start();
  await settled(f);
  const first = f.client.initiate.mock.calls[0];
  f.batch.retry(f.batch.state.rows[0].id);
  await settled(f);
  expect(f.client.initiate.mock.calls[1].slice(0, 3)).toEqual(first.slice(0, 3));
  expect(f.client.createImport).toHaveBeenCalledTimes(1);
  f.batch.dispose();
});
it('fresh instance restores server imports; missing local bytes never sends a PUT', async () => {
  const f = fixture();
  await f.batch.discover();
  await f.batch.open(id(99));
  expect(f.batch.state.rows[0].status).toBe('needs-file');
  f.batch.retry(id(50));
  await settled(f);
  expect(f.batch.state.rows[0].status).toBe('needs-file');
  expect(f.batch.state.rows[0].error).toBe('Válaszd ki újra az eredeti helyi fájlt a folytatáshoz.');
  expect(f.driver).not.toHaveBeenCalled();
  expect(f.hash).not.toHaveBeenCalled();
  expect(f.client.initiate).not.toHaveBeenCalled();
  f.batch.dispose();
});
it('verifies reselected content hash through resume before calling the real transfer driver', async () => {
  const f = fixture();
  await f.batch.open(id(99));
  f.batch.attach(id(50), image());
  f.batch.retry(id(50));
  await settled(f);
  expect(f.client.resume).toHaveBeenCalledWith(
    id(),
    { sizeBytes: 16, contentSha256: 'a'.repeat(64) },
    expect.any(AbortSignal),
  );
  expect(f.driver).toHaveBeenCalledTimes(1);
  expect(f.client.initiate).not.toHaveBeenCalled();
  f.batch.dispose();
});
it('rejects mismatched content and immediately resumes the same transfer with the correct file', async () => {
  const f = fixture();
  f.client.resume.mockRejectedValueOnce(new UploadRequestError('TRANSFER_SOURCE_MISMATCH'));
  await f.batch.open(id(99));
  f.batch.attach(id(50), image());
  f.batch.retry(id(50));
  await settled(f);
  expect(f.batch.state.rows[0].error).toContain('tartalma eltér');
  expect(f.batch.state.rows[0].retryAt).toBe(0);
  expect(f.driver).not.toHaveBeenCalled();

  f.batch.attach(id(50), image());
  f.batch.retry(id(50));
  await settled(f);
  expect(f.client.resume.mock.calls.map(([id]) => id)).toEqual([id(), id()]);
  expect(f.driver).toHaveBeenCalledTimes(1);
  expect(f.client.initiate).not.toHaveBeenCalled();
  expect(f.batch.summary.value.success).toBe(1);
  f.batch.dispose();
});
it('rejects a wrong reselected size before hashing or requesting grants', async () => {
  const f = fixture();
  await f.batch.open(id(99));
  f.batch.attach(id(50), new File(['wrong'], 'other.png'));
  expect(f.batch.state.rows[0].error).toContain('mérete eltér');
  expect(f.hash).not.toHaveBeenCalled();
  expect(f.driver).not.toHaveBeenCalled();
  f.batch.dispose();
});
it.each(['STORED', 'CONFIRMING', 'SUCCEEDED'] as const)(
  'finalizes %s without re-upload or local re-selection',
  async (state) => {
    const f = fixture();
    f.client.status.mockResolvedValue(transfer({ state }));
    f.client.getImport.mockResolvedValue({
      import: {} as never,
      items: [item({ transfer: transfer({ state: state === 'SUCCEEDED' ? 'OPEN' : state }) })],
      nextCursor: null,
    });
    await f.batch.open(id(99));
    f.batch.retry(id(50));
    await settled(f);
    expect(f.client.confirm).toHaveBeenCalledTimes(1);
    expect(f.driver).not.toHaveBeenCalled();
    expect(f.hash).not.toHaveBeenCalled();
    expect(f.batch.summary.value.success).toBe(1);
    f.batch.dispose();
  },
);
it('already successful persisted files remain successful with no new notification or requests', async () => {
  const f = fixture();
  f.client.getImport.mockResolvedValue({
    import: {} as never,
    items: [item({ transfer: transfer({ state: 'SUCCEEDED' }) })],
    nextCursor: null,
  });
  await f.batch.open(id(99));
  f.batch.retry(id(50));
  f.batch.start();
  expect(f.batch.summary.value.success).toBe(1);
  expect(f.batch.state.completionVersion).toBe(0);
  expect(f.client.confirm).not.toHaveBeenCalled();
  expect(f.driver).not.toHaveBeenCalled();
  f.batch.dispose();
});
it('fully received parts complete without local bytes and without another PUT', async () => {
  const f = fixture();
  f.client.status.mockResolvedValue(transfer({ completedBytes: 16, parts: [{ partNumber: 1, sizeBytes: 16 }] }));
  await f.batch.open(id(99));
  f.batch.retry(id(50));
  await settled(f);
  expect(f.client.complete).toHaveBeenCalledTimes(1);
  expect(f.client.confirm).toHaveBeenCalledTimes(1);
  expect(f.driver).not.toHaveBeenCalled();
  f.batch.dispose();
});
it('manual pause aborts local work without terminal server cancellation', async () => {
  const f = fixture();
  f.driver.mockImplementation(
    (_file, _t, signal) =>
      new Promise<void>((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new Error('abort')), { once: true }),
      ),
  );
  f.batch.add([image()]);
  f.batch.start();
  await vi.waitFor(() => expect(f.driver).toHaveBeenCalledTimes(1));
  f.batch.pauseAll();
  await settled(f);
  expect(f.batch.state.rows[0].status).toBe('paused');
  expect(f.client.cancel).not.toHaveBeenCalled();
  expect(f.batch.state.completionVersion).toBe(0);
  f.driver.mockResolvedValue(undefined);
  f.batch.retry(f.batch.state.rows[0].id);
  await settled(f);
  expect(f.client.initiate).toHaveBeenCalledTimes(1);
  expect(f.batch.summary.value.success).toBe(1);
  f.batch.dispose();
});
it('explicit terminal cancellation preserves the server-held reservation status', async () => {
  const f = fixture();
  await f.batch.open(id(99));
  await f.batch.cancel(id(50));
  expect(f.batch.state.rows[0].status).toBe('cancelled');
  expect(f.batch.state.rows[0].transfer?.reservationState).toBe('HELD');
  expect(f.driver).not.toHaveBeenCalled();
  f.batch.dispose();
});
it('can retry cleanup from a reopened cancelled transfer and shows the server-confirmed release', async () => {
  const f = fixture(),
    pending = transfer({ state: 'CANCELLED', tusStaged: true, cleanupState: 'PENDING' });
  f.client.getImport.mockResolvedValue({ import: {} as never, items: [item({ transfer: pending })], nextCursor: null });
  f.client.cancel.mockResolvedValue(
    transfer({ state: 'CANCELLED', tusStaged: true, cleanupState: 'VERIFIED', reservationState: 'RELEASED' }),
  );
  await f.batch.open(id(99));
  expect(f.batch.state.rows[0].notice).toContain('megmaradhat');
  await f.batch.cancel(id(50));
  expect(f.client.cancel).toHaveBeenCalledWith(pending.id, expect.any(AbortSignal));
  expect(f.batch.state.rows[0].notice).toContain('felszabadult');
  expect(f.batch.state.rows[0].status).toBe('cancelled');
  f.batch.dispose();
});
it('logout/401 stops further queued files and never emits a false success', async () => {
  const f = fixture();
  f.client.createImport.mockRejectedValue(new UploadRequestError('AUTH_REQUIRED'));
  f.batch.add([image(), image(), image()]);
  f.batch.start();
  await settled(f);
  expect(f.batch.state.authRequired).toBe(true);
  expect(f.client.initiate).not.toHaveBeenCalled();
  expect(f.batch.state.completionVersion).toBe(0);
  f.batch.dispose();
});
it('finishes a 20-file import after throttled finalization without re-uploading confirmed bytes', async () => {
  vi.useFakeTimers();
  const f = fixture(true);
  const confirm = f.client.confirm.getMockImplementation()!;
  const throttled = new Set<string>();
  f.client.complete.mockImplementation(async (id) => {
    const stored = transfer({ id, state: 'STORED', tusStaged: true, completedBytes: 16 });
    f.transfers.set(id, stored);
    return { transfer: stored, pending: false, retryAfterMs: 0 };
  });
  f.client.confirm.mockImplementation(async (...args) => {
    if (throttled.size < 4 && !throttled.has(args[0])) {
      throttled.add(args[0]);
      throw new UploadRequestError('RATE_LIMITED', 7000);
    }
    return confirm(...args);
  });
  f.batch.add(Array.from({ length: 20 }, image));
  f.batch.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.batch.state.rows[0].status).toBe('waiting-rate-limit');
  const calls = f.client.confirm.mock.calls.length;
  await vi.advanceTimersByTimeAsync(6999);
  expect(f.client.confirm).toHaveBeenCalledTimes(calls);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(f.batch.summary.value).toMatchObject({ success: 20, failed: 0 });
  expect(throttled.size).toBe(4);
  expect(f.client.createImport).toHaveBeenCalledTimes(1);
  expect(f.client.initiate).toHaveBeenCalledTimes(20);
  expect(f.tusDriver).toHaveBeenCalledTimes(20);
  expect(f.client.complete).toHaveBeenCalledTimes(20);
  f.batch.dispose();
});

it('recovers a throttled Uppy completion through the canonical API without another PUT', async () => {
  vi.useFakeTimers();
  const f = fixture();
  f.driver.mockImplementationOnce(async (_file, t) => {
    f.transfers.set(t.id, transfer({ id: t.id, completedBytes: 16 }));
    throw new UploadRequestError('UNAVAILABLE');
  });
  f.client.complete.mockRejectedValueOnce(new UploadRequestError('RATE_LIMITED', 7000));
  f.batch.add([image()]);
  f.batch.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.batch.state.rows[0].status).toBe('waiting-rate-limit');
  expect(f.client.complete).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(6999);
  expect(f.client.complete).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(f.client.complete).toHaveBeenCalledTimes(2);
  expect(f.batch.summary.value.success).toBe(1);
  expect(f.driver).toHaveBeenCalledTimes(1);
  f.batch.dispose();
});

it('bounds retries of the same admission and keeps its idempotency key', async () => {
  vi.useFakeTimers();
  const f = fixture();
  f.client.initiate.mockRejectedValue(new UploadRequestError('RATE_LIMITED', 7000));
  f.batch.add([image()]);
  f.batch.start();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(f.client.initiate).toHaveBeenCalledTimes(6);
  const attempts = f.client.initiate.mock.calls.map((args) => args.slice(0, 3));
  expect(attempts.every((args) => JSON.stringify(args) === JSON.stringify(attempts[0]))).toBe(true);
  expect(f.batch.summary.value.failed).toBe(1);
  f.batch.dispose();
});

it.each(['pause', 'dispose'])('prevents scheduled retry after %s', async (action) => {
  vi.useFakeTimers();
  const f = fixture();
  f.client.createImport.mockRejectedValue(new UploadRequestError('RATE_LIMITED', 7000));
  f.batch.add([image(), image(), image()]);
  f.batch.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(f.batch.state.rows.every((row) => row.status === 'waiting-rate-limit')).toBe(true);
  if (action === 'pause') f.batch.pauseAll();
  else f.batch.dispose();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(f.client.createImport).toHaveBeenCalledTimes(1);
  f.batch.dispose();
});

it('disposal fences out a delayed hash and does not create a durable operation', async () => {
  const f = fixture();
  let resolve!: (hash: string) => void;
  f.hash.mockImplementation(
    () =>
      new Promise<string>((r) => {
        resolve = r;
      }),
  );
  f.batch.add([image()]);
  f.batch.start();
  await vi.waitFor(() => expect(f.hash).toHaveBeenCalledTimes(1));
  f.batch.dispose();
  resolve('a'.repeat(64));
  await settled(f);
  expect(f.client.createImport).not.toHaveBeenCalled();
  expect(f.client.initiate).not.toHaveBeenCalled();
  expect(f.batch.state.completionVersion).toBe(0);
});
it('restores all import pages once and rejects cyclic cursors without replacing existing rows', async () => {
  const f = fixture();
  f.client.getImport
    .mockResolvedValueOnce({ import: {} as never, items: [item()], nextCursor: 'next' })
    .mockResolvedValueOnce({
      import: {} as never,
      items: [item({ clientFileId: id(52), fileId: id(53) })],
      nextCursor: null,
    });
  await f.batch.open(id(99));
  expect(f.batch.state.rows).toHaveLength(2);
  f.client.getImport.mockResolvedValue({ import: {} as never, items: [], nextCursor: 'loop' });
  await f.batch.open(id(98));
  expect(f.batch.state.rows).toHaveLength(2);
  expect(f.batch.state.loadError).not.toBe('');
  f.batch.dispose();
});

it('terminal cancel cannot exceed the global two-operation budget', async () => {
  const f = fixture();
  await f.batch.open(id(99));
  f.batch.add([image(), image()]);
  const releases: (() => void)[] = [];
  f.driver.mockImplementation(() => new Promise<void>((r) => releases.push(r)));
  f.batch.start();
  await vi.waitFor(() => expect(releases).toHaveLength(2));
  await f.batch.cancel(id(50));
  expect(f.client.cancel).not.toHaveBeenCalled();
  expect(f.batch.state.running).toBe(2);
  releases.forEach((r) => r());
  await settled(f);
  f.batch.dispose();
});

it('keeps a locally rejected file from queuing itself or starting a waiting file', async () => {
  const f = fixture();
  f.batch.add([new File([], 'empty.png', { type: 'image/png' }), image()]);
  const [rejected, waiting] = f.batch.state.rows;
  expect(f.batch.summary.value).toMatchObject({ failed: 0, rejected: 1, cancelled: 0 });

  f.batch.retry(rejected.id);
  f.batch.attach(rejected.id, image());
  expect(rejected.status).toBe('rejected');
  expect(rejected.error).toBe('Üres fájl nem tölthető fel.');
  expect(waiting.status).toBe('queued');
  await f.batch.cancel(rejected.id);
  await settled(f);
  expect(rejected.status).toBe('cancelled');
  expect(f.batch.summary.value).toMatchObject({ failed: 0, rejected: 0, cancelled: 1 });
  expect(waiting.status).toBe('queued');
  expect(f.client.createImport).not.toHaveBeenCalled();
  expect(f.driver).not.toHaveBeenCalled();

  f.batch.start();
  await settled(f);
  expect(waiting.status).toBe('success');
  expect(f.client.initiate).toHaveBeenCalledTimes(1);
  f.batch.dispose();
});
