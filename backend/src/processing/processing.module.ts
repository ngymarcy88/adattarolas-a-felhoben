import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { StorageModule } from '../storage/storage.module';
import { ProcessingStateService } from './processing-state.service';
import { ProcessingPublicationService } from './processing-publication.service';
import { imageMetadataPolicy, thumbnailProcessingPolicy } from './thumbnail-processor';

export const IMAGE_METADATA_STATE = Symbol('IMAGE_METADATA_STATE');

/** Shared application services; importing this module never starts processing. */
@Module({
  imports: [PrismaModule, StorageModule],
  providers: [
    {
      provide: IMAGE_METADATA_STATE,
      inject: [PrismaService, ConfigService],
      useFactory: (prisma: PrismaService, config: ConfigService) =>
        new ProcessingStateService(prisma, config, imageMetadataPolicy),
    },
    {
      provide: ProcessingStateService,
      inject: [PrismaService, ConfigService, IMAGE_METADATA_STATE],
      useFactory: (prisma: PrismaService, config: ConfigService, metadata: ProcessingStateService) =>
        new ProcessingStateService(prisma, config, thumbnailProcessingPolicy, metadata),
    },
    ProcessingPublicationService,
  ],
  exports: [ProcessingStateService, ProcessingPublicationService, IMAGE_METADATA_STATE],
})
export class ProcessingModule {}
