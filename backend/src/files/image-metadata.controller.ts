import { Body, Controller, Get, Header, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { OriginGuard } from '../auth/origin.guard';
import { SessionGuard, type AuthenticatedRequest } from '../auth/session.guard';
import { FileIdPipe } from './upload-confirm.guard';
import { ImageMetadataApiService } from './image-metadata-api.service';
import { ProcessingRetryPipe } from './processing.dto';
import { ProcessingRetryGuard, ThumbnailUrlGuard } from './processing.guard';

@Controller('files/:fileId/processing/image-metadata')
export class ImageMetadataController {
  constructor(private readonly metadata: ImageMetadataApiService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @UseGuards(SessionGuard, ThumbnailUrlGuard)
  status(@Req() request: AuthenticatedRequest, @Param('fileId', FileIdPipe) id: string) {
    return this.metadata.status(request.user.id, id);
  }

  @Post('retry')
  @Header('Cache-Control', 'no-store')
  @UseGuards(OriginGuard, SessionGuard, ProcessingRetryGuard)
  async retry(
    @Req() request: AuthenticatedRequest,
    @Param('fileId', FileIdPipe) id: string,
    @Body(ProcessingRetryPipe) input: { expectedRetryRevision: number },
    @Res() response: Response,
  ) {
    const { changed, body } = await this.metadata.retry(request.user.id, id, input.expectedRetryRevision);
    response.status(changed ? 202 : 200).json(body);
  }
}
