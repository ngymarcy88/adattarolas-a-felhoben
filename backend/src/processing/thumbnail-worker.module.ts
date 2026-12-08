import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/app-config.module';
import { IMAGE_METADATA_STATE, ProcessingModule } from './processing.module';
import { StorageModule } from '../storage/storage.module';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/storage.interface';
import { ImageMetadataProcessor, ThumbnailProcessor } from './thumbnail-processor';
import { ThumbnailWorker } from './thumbnail.worker';
import { ProcessingStateService } from './processing-state.service';
import { ProcessingPublicationService } from './processing-publication.service';

@Module({
  imports: [AppConfigModule, ProcessingModule, StorageModule],
  providers: [
    {
      provide: ThumbnailWorker,
      inject: [ProcessingStateService, OBJECT_STORAGE, ProcessingPublicationService, IMAGE_METADATA_STATE],
      useFactory: (
        state: ProcessingStateService,
        storage: ObjectStorage,
        publication: ProcessingPublicationService,
        metadataState: ProcessingStateService,
      ) =>
        new ThumbnailWorker(
          state,
          storage,
          new ThumbnailProcessor(),
          publication,
          new ThumbnailWorker(metadataState, storage, new ImageMetadataProcessor(), publication),
        ),
    },
  ],
})
export class ThumbnailWorkerModule {}
