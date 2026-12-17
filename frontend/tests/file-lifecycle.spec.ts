import { afterEach, expect, it, vi } from 'vitest';
import { createFileLifecycleClient } from '../src/api/file-lifecycle';

const origin = 'https://app.example.test';
const client = createFileLifecycleClient(origin + '/api/v1', () => origin);
const signal = new AbortController().signal;
const id = '00000000-0000-4000-8000-000000000101';
const token = 'A'.repeat(43);
const expiresAt = '2099-12-10T12:00:00.000Z';

afterEach(() => vi.unstubAllGlobals());

it('reads owner quota using a private request, and fails closed on invalid byte counters', async () => {
  const payload = { usedStorageBytes: 10, reservedStorageBytes: 20, storageLimitBytes: 100, availableStorageBytes: 70 };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(payload))
    .mockResolvedValueOnce(Response.json({ ...payload, reservedStorageBytes: -1 }));
  vi.stubGlobal('fetch', fetch);
  await expect(client.usage(signal)).resolves.toEqual(payload);
  expect(fetch).toHaveBeenCalledWith(
    origin + '/api/v1/storage/usage',
    expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
  );
  await expect(client.usage(signal)).rejects.toHaveProperty('status', 503);
});

it('creates an app-origin link and redeems with no cookies or referrer', async () => {
  const shareUrl = origin + '/share/' + token;
  const url = 'https://storage.example.test/object';
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ shareUrl, expiresAt }, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ url, expiresAt }));
  vi.stubGlobal('fetch', fetch);
  await expect(client.createShare(id, expiresAt, signal)).resolves.toEqual({ shareUrl, expiresAt });
  await expect(client.redeem(token, signal)).resolves.toEqual({ url, expiresAt });
  expect(fetch.mock.calls[0]).toEqual([
    origin + '/api/v1/files/' + id + '/share-links',
    expect.objectContaining({ method: 'POST', credentials: 'include', body: JSON.stringify({ expiresAt }) }),
  ]);
  expect(fetch.mock.calls[1]).toEqual([
    origin + '/api/v1/shares/' + token,
    expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }),
  ]);
});

it('does not navigate to untrusted share URLs or echo storage errors', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ shareUrl: 'https://other.example.test/share/' + token, expiresAt }))
    .mockResolvedValueOnce(Response.json({ error: token }, { status: 404 }));
  vi.stubGlobal('fetch', fetch);
  await expect(client.createShare(id, expiresAt, signal)).rejects.toHaveProperty('status', 503);
  await expect(client.redeem(token, signal)).rejects.toMatchObject({
    status: 404,
    message: expect.not.stringContaining(token),
  });
});

it('loads guest details without credentials, a referrer or a storage grant', async () => {
  const details = { originalName: 'nyári kép.jpg', sizeBytes: 2560, expiresAt };
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ ...details, url: 'unexpected', ownerId: id }));
  vi.stubGlobal('fetch', fetch);
  await expect(client.shareDetails(token, signal)).resolves.toEqual(details);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    origin + '/api/v1/shares/' + token + '/details',
    expect.objectContaining({
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    }),
  );
});
it('rejects malformed or expired details before showing a download action', async () => {
  const details = { originalName: 'file.png', sizeBytes: 48, expiresAt };
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await expect(client.shareDetails('bad', signal)).rejects.toHaveProperty('status', 404);
  expect(fetch).not.toHaveBeenCalled();
  for (const patch of [{ sizeBytes: -1 }, { sizeBytes: 0.1 }, { originalName: ' ' }, { expiresAt: 'invalid' }]) {
    fetch.mockResolvedValueOnce(Response.json({ ...details, ...patch }));
    await expect(client.shareDetails(token, signal)).rejects.toHaveProperty('status', 503);
  }
  fetch.mockResolvedValueOnce(Response.json({ ...details, expiresAt: '2000-01-01T00:00:00.000Z' }));
  await expect(client.shareDetails(token, signal)).rejects.toHaveProperty('status', 404);
});
