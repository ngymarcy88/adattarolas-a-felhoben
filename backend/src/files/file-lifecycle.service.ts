import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/app-config';
import { ApiError } from '../common/errors/api-error';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProcessingStateService } from '../processing/processing-state.service';
import { encodeFileCursor, type FileListQuery } from './file-list.query';
import { FilePreviewService } from './file-preview.service';

const hour = 3600_000;
const retention = 30 * 24 * hour;
const fileSelect = {
  id: true,
  originalName: true,
  sizeBytes: true,
  mimeType: true,
  detectedMimeType: true,
  status: true,
  createdAt: true,
  deletedAt: true,
  purgeAfter: true,
} satisfies Prisma.FileObjectSelect;
const tokenDigest = (token: string) => createHash('sha256').update(token, 'ascii').digest('hex');
function publicFile(file: Prisma.FileObjectGetPayload<{ select: typeof fileSelect }>) {
  const { id, originalName, mimeType, detectedMimeType, status, createdAt, deletedAt, purgeAfter, sizeBytes } = file;
  return {
    id,
    originalName,
    mimeType,
    detectedMimeType,
    status,
    createdAt,
    deletedAt,
    purgeAfter,
    sizeBytes: Number(sizeBytes),
  };
}
const invalidLink = () => new ApiError('SHARE_LINK_INVALID_OR_EXPIRED');

@Injectable()
export class FileLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly processing: ProcessingStateService,
    private readonly preview: FilePreviewService,
  ) {}

  async usage(ownerId: string) {
    const quota = await this.database(() =>
      this.prisma.user.findUnique({
        where: { id: ownerId },
        select: { usedStorageBytes: true, reservedStorageBytes: true, storageLimitBytes: true },
      }),
    );
    if (!quota) throw new ApiError('AUTH_REQUIRED');
    const values = [quota.usedStorageBytes, quota.reservedStorageBytes, quota.storageLimitBytes].map(Number);
    if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) throw new ApiError('DATABASE_UNAVAILABLE');
    const [usedStorageBytes, reservedStorageBytes, storageLimitBytes] = values as [number, number, number];
    return {
      usedStorageBytes,
      reservedStorageBytes,
      storageLimitBytes,
      availableStorageBytes: Math.max(storageLimitBytes - usedStorageBytes - reservedStorageBytes, 0),
    };
  }

  async trash(ownerId: string, { cursor, limit }: FileListQuery) {
    const rows = await this.database(() =>
      this.prisma.fileObject.findMany({
        where: {
          ownerId,
          status: 'SOFT_DELETED',
          purgeAfter: { gt: new Date() },
          ...(cursor
            ? { OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }] }
            : {}),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: fileSelect,
      }),
    );
    const hasNextPage = rows.length > limit;
    const items = rows.slice(0, limit);
    return {
      items: items.map(publicFile),
      nextCursor: hasNextPage ? encodeFileCursor(items[limit - 1]!, 'trash-v1') : null,
      hasNextPage,
    };
  }

  delete(ownerId: string, id: string, requestId?: string) {
    return this.locked(ownerId, id, async (tx, file, now) => {
      if (file.status === 'SOFT_DELETED') return { file: publicFile(file) };
      if (file.status !== 'ACTIVE') throw new ApiError('FILE_NOT_FOUND');
      const deleted = await tx.fileObject.update({
        where: { id },
        data: {
          status: 'SOFT_DELETED',
          deletedAt: now,
          purgeAfter: new Date(+now + retention),
          updatedAt: now,
        },
        select: fileSelect,
      });
      await tx.shareLink.deleteMany({ where: { fileObjectId: id } });
      await this.processing.cancelFileJobs(tx, ownerId, id, now);
      await this.audit(tx, 'FILE_SOFT_DELETED', ownerId, id, now, requestId);
      return { file: publicFile(deleted) };
    });
  }

  restore(ownerId: string, id: string, requestId?: string) {
    return this.locked(ownerId, id, async (tx, file, now) => {
      if (file.status !== 'SOFT_DELETED' || !file.purgeAfter || +file.purgeAfter <= +now) {
        throw new ApiError('RESTORE_NOT_ALLOWED');
      }
      const restored = await tx.fileObject.update({
        where: { id },
        data: {
          status: 'ACTIVE',
          deletedAt: null,
          purgeAfter: null,
          updatedAt: now,
        },
        select: fileSelect,
      });
      await this.audit(tx, 'FILE_RESTORED', ownerId, id, now, requestId);
      return { file: publicFile(restored) };
    });
  }

  createShare(ownerId: string, id: string, expiresAt: Date, requestId?: string) {
    return this.locked(ownerId, id, async (tx, file, now) => {
      if (file.status !== 'ACTIVE') throw new ApiError('FILE_NOT_FOUND');
      const ttl = +expiresAt - +now;
      if (!Number.isFinite(ttl) || ttl < hour || ttl > 7 * 24 * hour) throw new ApiError('SHARE_EXPIRY_INVALID');
      const token = randomBytes(32).toString('base64url');
      const shareUrl = new URL('/share/' + token, this.config.getOrThrow<AppConfig>('app').frontendPublicUrl).href;
      const link = await tx.shareLink.create({
        data: {
          createdByUserId: ownerId,
          fileObjectId: id,
          tokenHash: tokenDigest(token),
          createdAt: now,
          expiresAt,
        },
        select: { id: true, expiresAt: true },
      });
      await this.audit(tx, 'SHARE_LINK_CREATED', ownerId, id, now, requestId);
      return { id: link.id, shareUrl, expiresAt: link.expiresAt };
    });
  }

  private shareFilter(token: string) {
    if (
      token.length !== 43 ||
      !/^[A-Za-z0-9_-]+$/.test(token) ||
      Buffer.from(token, 'base64url').toString('base64url') !== token
    ) {
      throw invalidLink();
    }
    return {
      tokenHash: tokenDigest(token),
      expiresAt: { gt: new Date() },
      fileObject: { status: 'ACTIVE', deletedAt: null },
    } satisfies Prisma.ShareLinkWhereInput;
  }

  async shareDetails(token: string) {
    const where = this.shareFilter(token);
    const link = await this.database(() =>
      this.prisma.shareLink.findFirst({
        where,
        select: {
          expiresAt: true,
          fileObject: { select: { originalName: true, sizeBytes: true, status: true, deletedAt: true } },
        },
      }),
    );
    if (
      !link ||
      +link.expiresAt <= Date.now() ||
      link.fileObject.status !== 'ACTIVE' ||
      link.fileObject.deletedAt !== null
    )
      throw invalidLink();
    const { originalName, sizeBytes } = link.fileObject;
    return { originalName, sizeBytes: Number(sizeBytes), expiresAt: link.expiresAt };
  }

  async redeem(token: string) {
    const lookup = () => {
      const where = this.shareFilter(token);
      return this.database(() =>
        this.prisma.shareLink.findFirst({
          where,
          select: { id: true, fileObjectId: true, createdByUserId: true, expiresAt: true },
        }),
      );
    };
    const link = await lookup();
    if (!link) throw invalidLink();
    let access;
    try {
      access = await this.preview.download(link.createdByUserId, link.fileObjectId, +link.expiresAt);
    } catch (error) {
      if (+link.expiresAt <= Date.now() || (error instanceof ApiError && error.code === 'FILE_NOT_FOUND'))
        throw invalidLink();
      throw error;
    }
    const current = await lookup();
    if (current?.id !== link.id || +current.expiresAt !== +link.expiresAt || +link.expiresAt <= Date.now())
      throw invalidLink();
    return access;
  }

  private locked<T>(
    ownerId: string,
    id: string,
    action: (
      tx: Prisma.TransactionClient,
      file: Prisma.FileObjectGetPayload<{ select: typeof fileSelect }>,
      now: Date,
    ) => Promise<T>,
  ): Promise<T> {
    return this.database(() =>
      this.prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
          await tx.$executeRaw`SET LOCAL statement_timeout = '4s'`;
          await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${ownerId}::uuid FOR UPDATE`;
          const locked = await tx.$queryRaw<
            { id: string }[]
          >`SELECT id FROM "FileObject" WHERE id = ${id}::uuid AND "ownerId" = ${ownerId}::uuid FOR UPDATE`;
          if (!locked.length) throw new ApiError('FILE_NOT_FOUND');
          const file = await tx.fileObject.findUniqueOrThrow({ where: { id }, select: fileSelect });
          const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS "now"`;
          if (!clock || !Number.isFinite(+clock.now)) throw new ApiError('DATABASE_UNAVAILABLE');
          return action(tx, file, clock.now);
        },
        { isolationLevel: 'ReadCommitted', maxWait: 5000, timeout: 5000 },
      ),
    );
  }

  private async audit(
    tx: Prisma.TransactionClient,
    action: string,
    ownerId: string,
    id: string,
    now: Date,
    requestId?: string,
  ) {
    await tx.auditEvent.create({
      data: {
        actorUserId: ownerId,
        action,
        resourceType: 'FILE_OBJECT',
        resourceId: id,
        requestId: requestId ?? randomUUID(),
        createdAt: now,
      },
    });
  }

  private async database<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('DATABASE_UNAVAILABLE');
    }
  }
}
