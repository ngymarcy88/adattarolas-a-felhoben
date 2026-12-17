import { createHash, randomBytes } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import { ApiError } from '../src/common/errors/api-error';
import { FileLifecycleService } from '../src/files/file-lifecycle.service';
import { shareExpiry } from '../src/files/file-lifecycle.controller';
import { FileListQuery, FileListQueryPipe, TrashListQueryPipe } from '../src/files/file-list.query';
import type { FilePreviewService } from '../src/files/file-preview.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { ProcessingStateService } from '../src/processing/processing-state.service';

const owner = '00000000-0000-4000-8000-000000000101';
const fileId = '00000000-0000-4000-8000-000000000102';
const other = '00000000-0000-4000-8000-000000000103';
const code = (name: string) => expect.objectContaining({ code: name });
const oneDay = 86_400_000;

function fixture() {
  const now = new Date();
  let file = {
    id: fileId,
    ownerId: owner,
    originalName: 'test.png',
    mimeType: 'image/png',
    detectedMimeType: 'image/png',
    sizeBytes: 16n,
    createdAt: now,
    status: 'ACTIVE',
    deletedAt: null as Date | null,
    purgeAfter: null as Date | null,
  };
  type Link = { id: string; createdByUserId: string; fileObjectId: string; tokenHash: string; expiresAt: Date };
  let links: Link[] = [];
  const cancelFileJobs = jest.fn();
  const tx = {
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn((sql: TemplateStringsArray, ...params: string[]) => {
      if (sql[0]?.includes('clock_timestamp')) return [{ now }];
      if (sql[0]?.includes('"FileObject"')) return params[0] === fileId && params[1] === owner ? [{ id: fileId }] : [];
      return [{ id: params[0] }];
    }),
    fileObject: {
      findUniqueOrThrow: jest.fn(() => {
        const { ownerId: _owner, ...publicFields } = file;
        return publicFields;
      }),
      findMany: jest.fn(() => (file.status === 'SOFT_DELETED' ? [file] : [])),
      update: jest.fn(({ data }) => {
        const { updatedAt: _updated, ...fields } = data;
        file = { ...file, ...fields };
        const { ownerId: _owner, ...publicFields } = file;
        return publicFields;
      }),
    },
    shareLink: {
      create: jest.fn(({ data }) => {
        const link = { id: '00000000-0000-4000-8000-000000000104', ...data } as Link;
        links.push(link);
        return { id: link.id, expiresAt: link.expiresAt };
      }),
      deleteMany: jest.fn(() => {
        links = [];
      }),
      findFirst: jest.fn(({ where }) => {
        const match = links.find(
          (link) =>
            link.tokenHash === where.tokenHash &&
            link.expiresAt > where.expiresAt.gt &&
            file.status === where.fileObject.status &&
            file.deletedAt === where.fileObject.deletedAt,
        );
        return match ? { ...match, fileObject: file } : null;
      }),
    },
    auditEvent: { create: jest.fn() },
    user: { findUnique: jest.fn(() => ({ usedStorageBytes: 20n, reservedStorageBytes: 9n, storageLimitBytes: 100n })) },
  };
  let tail = Promise.resolve();
  const prisma = {
    ...tx,
    $transaction: (fn: (value: typeof tx) => Promise<unknown>) => {
      const result = tail.then(async () => {
        const before = file;
        const beforeLinks = [...links];
        try {
          return await fn(tx);
        } catch (error) {
          file = before;
          links = beforeLinks;
          throw error;
        }
      });
      tail = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
  };
  const config = { getOrThrow: () => ({ frontendPublicUrl: 'https://cloudvault.example.test' }) };
  const preview = {
    download: jest.fn().mockResolvedValue({
      url: 'https://storage.example.test/read',
      expiresAt: new Date(+now + 10_000).toISOString(),
    }),
  };
  const service = new FileLifecycleService(
    prisma as unknown as PrismaService,
    config as unknown as ConfigService,
    { cancelFileJobs } as unknown as ProcessingStateService,
    preview as unknown as FilePreviewService,
  );
  return {
    service,
    now,
    tx,
    preview,
    cancelFileJobs,
    get links() {
      return links;
    },
    get file() {
      return file;
    },
  };
}

it('projects quota counters and subtracts both used and reserved from available space', async () => {
  const { service, tx } = fixture();
  await expect(service.usage(owner)).resolves.toEqual({
    usedStorageBytes: 20,
    reservedStorageBytes: 9,
    storageLimitBytes: 100,
    availableStorageBytes: 71,
  });
  tx.user.findUnique.mockReturnValueOnce({ usedStorageBytes: 123n, reservedStorageBytes: 9n, storageLimitBytes: 100n });
  await expect(service.usage(owner)).resolves.toMatchObject({ availableStorageBytes: 0 });
});

it('stores only the digest, and revokes an existing link across delete and restore without writing quota', async () => {
  const { service, now, tx, preview, cancelFileJobs } = fixture();
  const expiry = new Date(+now + oneDay);
  const created = await service.createShare(owner, fileId, expiry);
  const token = new URL(created.shareUrl).pathname.split('/').pop()!;
  expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  expect(tx.shareLink.create.mock.calls[0]![0].data.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
  expect(JSON.stringify([...tx.shareLink.create.mock.calls, ...tx.auditEvent.create.mock.calls])).not.toContain(token);
  await expect(service.redeem(token)).resolves.toHaveProperty('url');
  expect(preview.download).toHaveBeenCalledWith(owner, fileId, +expiry);
  const result = await service.delete(owner, fileId);
  expect(result.file).toMatchObject({
    status: 'SOFT_DELETED',
    deletedAt: now,
    purgeAfter: new Date(+now + 30 * oneDay),
  });
  await service.delete(owner, fileId);
  expect(cancelFileJobs).toHaveBeenCalledTimes(1);
  expect(tx.fileObject.update).toHaveBeenCalledTimes(1);
  await expect(service.redeem(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
  await expect(service.restore(owner, fileId)).resolves.toMatchObject({
    file: { status: 'ACTIVE', deletedAt: null, purgeAfter: null },
  });
  await expect(service.redeem(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
  expect(tx.fileObject.update.mock.calls.map(([arg]) => arg.data)).toEqual([
    { status: 'SOFT_DELETED', deletedAt: now, purgeAfter: new Date(+now + 30 * oneDay), updatedAt: now },
    { status: 'ACTIVE', deletedAt: null, purgeAfter: null, updatedAt: now },
  ]);
});

it('checks ownership and state before modifying files or creating links, and enforces the expiry bounds', async () => {
  const { service, now, file, tx } = fixture();
  const expiry = new Date(+now + oneDay);
  await expect(service.delete(other, fileId)).rejects.toEqual(code('FILE_NOT_FOUND'));
  await expect(service.restore(other, fileId)).rejects.toEqual(code('FILE_NOT_FOUND'));
  await expect(service.createShare(other, fileId, expiry)).rejects.toEqual(code('FILE_NOT_FOUND'));
  for (const invalid of [new Date(+now + 3_599_999), new Date(+now + 7 * oneDay + 1)]) {
    await expect(service.createShare(owner, fileId, invalid)).rejects.toEqual(code('SHARE_EXPIRY_INVALID'));
  }
  expect(tx.shareLink.create).not.toHaveBeenCalled();
  file.status = 'SOFT_DELETED';
  file.purgeAfter = now;
  await expect(service.restore(owner, fileId)).rejects.toEqual(code('RESTORE_NOT_ALLOWED'));
  await expect(service.createShare(owner, fileId, expiry)).rejects.toEqual(code('FILE_NOT_FOUND'));
});

it('discards a signed URL if deletion and restoration happened while it was generated', async () => {
  const { service, now, preview } = fixture();
  const created = await service.createShare(owner, fileId, new Date(+now + oneDay));
  const token = new URL(created.shareUrl).pathname.split('/').pop()!;
  preview.download.mockImplementationOnce(async () => {
    await service.delete(owner, fileId);
    await service.restore(owner, fileId);
    return { url: 'https://storage.example.test/stale' };
  });
  await expect(service.redeem(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
});

it('rolls back deletion and revocation when processing cancellation fails', async () => {
  const f = fixture();
  const created = await f.service.createShare(owner, fileId, new Date(+f.now + oneDay));
  f.cancelFileJobs.mockRejectedValueOnce(new Error('synthetic DB fault'));
  await expect(f.service.delete(owner, fileId)).rejects.toEqual(code('DATABASE_UNAVAILABLE'));
  expect(f.file.status).toBe('ACTIVE');
  await expect(f.service.redeem(created.shareUrl.split('/').pop()!)).resolves.toHaveProperty('url');
});

it('uses the same public error for expired and invalid links without issuing a read grant', async () => {
  const f = fixture();
  const created = await f.service.createShare(owner, fileId, new Date(+f.now + oneDay));
  f.links[0]!.expiresAt = new Date(+f.now - 1);
  for (const token of ['malformed', randomBytes(32).toString('base64url'), created.shareUrl.split('/').pop()!]) {
    await expect(f.service.shareDetails(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
    await expect(f.service.redeem(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
  }
  expect(f.preview.download).not.toHaveBeenCalled();
});

it('returns the public expiry error if storage signing fails after the link expires', async () => {
  const { service, now, preview } = fixture();
  const expiresAt = new Date(+now + oneDay);
  const created = await service.createShare(owner, fileId, expiresAt);
  const clock = jest.spyOn(Date, 'now');
  try {
    preview.download.mockImplementationOnce(async () => {
      clock.mockReturnValue(+expiresAt);
      throw new ApiError('STORAGE_UNAVAILABLE');
    });
    await expect(service.redeem(created.shareUrl.split('/').pop()!)).rejects.toEqual(
      code('SHARE_LINK_INVALID_OR_EXPIRED'),
    );
  } finally {
    clock.mockRestore();
  }
});

it('paginates only owner trash with its own cursor scope and filters by retention', async () => {
  const f = fixture();
  await f.service.delete(owner, fileId);
  const otherFile = { ...f.file, id: other };
  f.tx.fileObject.findMany.mockReturnValueOnce([f.file, otherFile]);
  const page = await f.service.trash(owner, new FileListQuery(1));
  expect(page.items).toHaveLength(1);
  const query = { cursor: page.nextCursor };
  expect(new TrashListQueryPipe().transform(query).cursor?.id).toBe(fileId);
  expect(() => new FileListQueryPipe().transform(query)).toThrow(code('CURSOR_INVALID'));
  expect(f.tx.fileObject.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { ownerId: owner, status: 'SOFT_DELETED', purgeAfter: { gt: expect.any(Date) } },
    }),
  );
});

it('rejects normalized and non-ISO share dates', () => {
  expect(shareExpiry({ expiresAt: '2026-12-10T12:00:00Z' })).toEqual(new Date('2026-12-10T12:00:00.000Z'));
  for (const expiresAt of ['2026-02-31T12:00:00Z', '2026-12-10T12:00:00', '2026-12-10']) {
    expect(() => shareExpiry({ expiresAt })).toThrow(code('VALIDATION_ERROR'));
  }
});

it('exposes only the shared name, byte count and link expiry without signing a URL', async () => {
  const { service, now, preview, tx } = fixture();
  const expiresAt = new Date(+now + oneDay);
  const created = await service.createShare(owner, fileId, expiresAt);
  const token = created.shareUrl.split('/').pop()!;
  await expect(service.shareDetails(token)).resolves.toEqual({ originalName: 'test.png', sizeBytes: 16, expiresAt });
  expect(JSON.stringify(tx.shareLink.findFirst.mock.calls)).not.toContain(token);
  expect(preview.download).not.toHaveBeenCalled();
  await service.delete(owner, fileId);
  await expect(service.shareDetails(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
  await service.restore(owner, fileId);
  await expect(service.shareDetails(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
});

it('rejects details for a non-active file or an expiry reached during lookup', async () => {
  const f = fixture();
  const expiry = new Date(+f.now + oneDay);
  const { shareUrl } = await f.service.createShare(owner, fileId, expiry);
  const token = shareUrl.split('/').pop()!;
  f.file.status = 'PENDING';
  await expect(f.service.shareDetails(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
  f.file.status = 'ACTIVE';
  const clock = jest.spyOn(Date, 'now').mockReturnValue(+expiry);
  try {
    await expect(f.service.shareDetails(token)).rejects.toEqual(code('SHARE_LINK_INVALID_OR_EXPIRED'));
  } finally {
    clock.mockRestore();
  }
});
