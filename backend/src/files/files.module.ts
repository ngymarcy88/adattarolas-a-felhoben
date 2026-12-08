import { UppyController, UppySameOriginGuard } from '../multipart/uppy.controller';
import { MultipartController, MultipartGuard } from '../multipart/multipart.controller';
import { TusStagingController } from '../multipart/tus-staging.controller';
import { TusStagingService } from '../multipart/tus-staging.service';
import { TusCleanupService } from '../multipart/tus-cleanup.service';
import { MultipartService } from '../multipart/multipart.service';
import { MultipartImportsService } from '../multipart/multipart-imports.service';
import { MultipartStore } from '../multipart/multipart.store';
import { MultipartLimits } from '../multipart/multipart.limit';
import { MultipartFilePipe } from '../multipart/multipart.dto';
import { ProcessingController } from './processing.controller';
import { ProcessingApiService } from './processing-api.service';
import { ImageMetadataApiService } from './image-metadata-api.service';
import { ImageMetadataController } from './image-metadata.controller';
import { ProcessingStatusPipe, ProcessingRetryPipe } from './processing.dto';
import { ProcessingStatusGuard, ProcessingRetryGuard, ThumbnailUrlGuard } from './processing.guard';
import { UploadStateService } from './upload-state.service';
import { UploadConfirmService } from './upload-confirm.service';
import { FileIdPipe, UploadConfirmGuard } from './upload-confirm.guard';
import { UploadCleanupService } from './upload-cleanup.service';
import { UploadCleanupWorker } from './upload-cleanup.worker';
import { Module } from '@nestjs/common';
import { ProcessingModule } from '../processing/processing.module';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { StorageModule } from '../storage/storage.module';
import { FilesController } from './files.controller';
import { UploadInitService } from './upload-init.service';
import { UploadInitValidationPipe } from './upload-init.dto';
import { UploadInitGuard } from './upload-init.guard';
import { FileListService } from './file-list.service';
import { FileListQueryPipe, TrashListQueryPipe } from './file-list.query';
import { FileListGuard, PublicShareGuard } from './file-list.guard';
import { FilePreviewService } from './file-preview.service';
import { FilePreviewGuard } from './file-preview.guard';
import { FileLifecycleService } from './file-lifecycle.service';
import { FileLifecycleController } from './file-lifecycle.controller';

@Module({
  imports: [AuthModule, PrismaModule, StorageModule, ProcessingModule],
  controllers: [
    UppyController,
    FilesController,
    ProcessingController,
    ImageMetadataController,
    MultipartController,
    TusStagingController,
    FileLifecycleController,
  ],
  providers: [
    FileLifecycleService,
    TrashListQueryPipe,
    PublicShareGuard,
    TusStagingService,
    TusCleanupService,
    UppySameOriginGuard,
    MultipartService,
    MultipartImportsService,
    MultipartStore,
    MultipartLimits,
    MultipartFilePipe,
    MultipartGuard,
    ProcessingApiService,
    ImageMetadataApiService,
    ProcessingStatusPipe,
    ProcessingRetryPipe,
    ProcessingStatusGuard,
    ProcessingRetryGuard,
    ThumbnailUrlGuard,
    FilePreviewService,
    FilePreviewGuard,
    FileListService,
    FileListQueryPipe,
    FileListGuard,
    UploadStateService,
    UploadConfirmService,
    FileIdPipe,
    UploadConfirmGuard,
    UploadCleanupService,
    UploadCleanupWorker,
    UploadInitService,
    UploadInitValidationPipe,
    UploadInitGuard,
  ],
})
export class FilesModule {}
