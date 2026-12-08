import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../common/errors/api-error';
import { PrismaService } from '../prisma/prisma.service';
import { IMAGE_METADATA_STATE } from '../processing/processing.module';
import {
  ProcessingStateError,
  ProcessingStateService,
  processingSourceFingerprint,
} from '../processing/processing-state.service';
import { imageMetadataPolicy, validImageMetadata } from '../processing/thumbnail-processor';

const policy = imageMetadataPolicy;

@Injectable()
export class ImageMetadataApiService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(IMAGE_METADATA_STATE) private readonly state: ProcessingStateService,
  ) {}

  private async read(ownerId: string, id: string) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const file = await tx.fileObject.findFirst({
            where: { id, ownerId, status: 'ACTIVE', deletedAt: null },
            select: { id: true, sizeBytes: true, storageKey: true, detectedMimeType: true, mimeType: true },
          });
          if (!file) throw new ApiError('FILE_NOT_FOUND');
          if (file.mimeType !== file.detectedMimeType || !policy.supportedMimeTypes.includes(file.mimeType)) {
            throw new ApiError('PREVIEW_NOT_ALLOWED');
          }
          const job = await tx.processingJob.findFirst({
            where: { ownerId, fileObjectId: id, processorKey: policy.key, processorVersion: policy.version },
            select: {
              id: true,
              implementationFingerprint: true,
              sourceFingerprint: true,
              state: true,
              retryable: true,
              retryRevision: true,
              totalAttemptCount: true,
              imageWidth: true,
              imageHeight: true,
              imageCapturedAt: true,
            },
          });
          if (
            job &&
            (job.implementationFingerprint !== policy.implementationFingerprint ||
              job.sourceFingerprint !== processingSourceFingerprint(file))
          )
            throw new ApiError('PROCESSING_UNAVAILABLE');
          return job;
        },
        { isolationLevel: 'RepeatableRead', maxWait: 5000, timeout: 5000 },
      );
    } catch (cause) {
      if (cause instanceof ApiError) throw cause;
      throw new ApiError('PROCESSING_UNAVAILABLE');
    }
  }

  async status(ownerId: string, fileId: string) {
    const job = await this.read(ownerId, fileId);
    let result = null;
    if (job?.state === 'SUCCEEDED') {
      result = { width: job.imageWidth, height: job.imageHeight, capturedAt: job.imageCapturedAt };
      if (!validImageMetadata(result)) throw new ApiError('PROCESSING_UNAVAILABLE');
    }
    return {
      fileId,
      processorKey: policy.key,
      processorVersion: policy.version,
      state: job?.state ?? 'NOT_SCHEDULED',
      retryRevision: job?.retryRevision ?? 0,
      retryable: Boolean(job?.retryable && job.retryRevision < 2 && job.totalAttemptCount < 9),
      result,
    };
  }

  async retry(ownerId: string, fileId: string, revision: number) {
    const job = await this.read(ownerId, fileId);
    if (!job) throw new ApiError('PROCESSING_RETRY_NOT_ALLOWED');
    try {
      const outcome = await this.state.retryWithOutcome(ownerId, fileId, job.id, revision);
      return {
        changed: outcome.changed,
        body: {
          fileId,
          processorKey: policy.key,
          processorVersion: policy.version,
          state: outcome.job.state,
          retryRevision: outcome.job.retryRevision,
        },
      };
    } catch (cause) {
      if (cause instanceof ProcessingStateError) {
        if (['SOURCE_NOT_ACTIVE', 'PROCESSING_NOT_FOUND'].includes(cause.code)) throw new ApiError('FILE_NOT_FOUND');
        if (['PROCESSING_STATE_CONFLICT', 'PROCESSING_RETRY_EXHAUSTED'].includes(cause.code)) {
          throw new ApiError('PROCESSING_RETRY_NOT_ALLOWED');
        }
      }
      throw new ApiError('PROCESSING_UNAVAILABLE');
    }
  }
}
