import sharp from 'sharp';
import { ApiError } from '../src/common/errors/api-error';
import { ImageMetadataApiService } from '../src/files/image-metadata-api.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { ProcessingStateService } from '../src/processing/processing-state.service';
import { ImageMetadataProcessor, imageMetadataPolicy } from '../src/processing/thumbnail-processor';
import {
  processingFixture,
  processingPolicy,
  processingOwner as owner,
  processingFile as fileId,
  processingWorker as workerId,
  candidate,
} from './helpers/processing-fixture';
import { solidImage } from './helpers/thumbnail-fixture';

jest.setTimeout(30000);

it('extracts only dimensions and a valid EXIF original capture time', async () => {
  const input = await sharp({ create: { width: 32, height: 16, channels: 3, background: 'orange' } })
    .withExif({ IFD0: { Artist: 'Synthetic artist' }, IFD2: { DateTimeOriginal: '2024:02:29 12:30:45' } })
    .jpeg()
    .toBuffer();
  const processor = new ImageMetadataProcessor();
  expect(await processor.process(input, 'image/jpeg')).toEqual({
    kind: 'metadata',
    width: 32,
    height: 16,
    capturedAt: '2024-02-29T12:30:45',
    implementationFingerprint: imageMetadataPolicy.implementationFingerprint,
  });
});

it('publishes explicit absence for untagged images and rejects a truncated raster', async () => {
  const processor = new ImageMetadataProcessor();
  const png = await solidImage('png');
  await expect(processor.process(png, 'image/png')).resolves.toMatchObject({ width: 32, height: 16, capturedAt: null });
  await expect(processor.process(png.subarray(0, 48), 'image/png')).rejects.toMatchObject({
    code: 'PROCESSOR_INPUT_INVALID',
  });
});

it('keeps processor jobs independent and finalizes only under the current fence without charging bytes', async () => {
  const f = processingFixture(imageMetadataPolicy);
  const db = f.db as unknown as PrismaService;
  const thumbnail = new ProcessingStateService(db, f.config, processingPolicy, f.service);
  for (let i = 0; i < 2; i++) {
    await db.$transaction((tx) =>
      thumbnail.enqueueConfirmedFile(tx, f.file as Parameters<typeof thumbnail.enqueueConfirmedFile>[1]),
    );
  }
  expect(f.jobs.map((j) => j.processorKey)).toEqual(['thumbnail', 'image-metadata']);
  const job = f.jobs[1]!;
  const first = (await f.service.claim(owner, fileId, job.id, workerId))!;
  f.advance(90001);
  const current = (await f.service.claim(owner, fileId, job.id, workerId))!;
  await f.service.captureSource(current, candidate.sourceSha256, candidate.sourceETag);
  const output = {
    kind: 'metadata' as const,
    width: 32,
    height: 16,
    capturedAt: null,
    implementationFingerprint: imageMetadataPolicy.implementationFingerprint,
  };
  await expect(f.service.finalizeImageMetadata(first, output)).rejects.toMatchObject({ code: 'PROCESSING_LEASE_LOST' });
  f.writes = 0;
  f.failWrite = 3;
  await expect(f.service.finalizeImageMetadata(current, output)).rejects.toMatchObject({
    code: 'PROCESSING_DATABASE_UNAVAILABLE',
  });
  expect(f.jobs[1]).toMatchObject({ state: 'RUNNING' });
  expect(f.audits).toHaveLength(0);
  f.failWrite = 0;
  await f.service.finalizeImageMetadata(current, output);
  await expect(f.service.finalizeImageMetadata(current, output)).rejects.toMatchObject({
    code: 'PROCESSING_LEASE_LOST',
  });
  expect(f.audits).toHaveLength(1);
  expect(f.results).toHaveLength(0);
  expect(f.user).toMatchObject({ usedStorageBytes: 100n, reservedStorageBytes: 0n });
  expect(f.jobs[0]).toMatchObject({ state: 'QUEUED', processorKey: 'thumbnail' });

  const api = new ImageMetadataApiService(db, f.service);
  await expect(api.status(owner, fileId)).resolves.toMatchObject({
    state: 'SUCCEEDED',
    result: { width: 32, height: 16, capturedAt: null },
  });
  await expect(api.status(workerId, fileId)).rejects.toMatchObject({ code: 'FILE_NOT_FOUND' });
  f.file.status = 'SOFT_DELETED';
  await expect(api.status(owner, fileId)).rejects.toBeInstanceOf(ApiError);
});
