import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { OriginGuard } from '../auth/origin.guard';
import { SessionGuard, type AuthenticatedRequest } from '../auth/session.guard';
import { ApiError } from '../common/errors/api-error';
import { FileLifecycleService } from './file-lifecycle.service';
import { FileListGuard, PublicShareGuard } from './file-list.guard';
import { FileListQuery, TrashListQueryPipe } from './file-list.query';
import { FileIdPipe } from './upload-confirm.guard';

type OwnerRequest = AuthenticatedRequest & { requestId?: string };

export function shareExpiry(value: unknown): Date {
  if (
    !value ||
    typeof value !== 'object' ||
    Object.keys(value).length !== 1 ||
    !('expiresAt' in value) ||
    typeof value.expiresAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value.expiresAt)
  ) {
    throw new ApiError('VALIDATION_ERROR');
  }
  const date = new Date(value.expiresAt);
  const canonical = value.expiresAt.length === 20 ? value.expiresAt.slice(0, -1) + '.000Z' : value.expiresAt;
  if (!Number.isFinite(+date) || date.toISOString() !== canonical) {
    throw new ApiError('VALIDATION_ERROR');
  }
  return date;
}

@Controller()
export class FileLifecycleController {
  constructor(private readonly files: FileLifecycleService) {}

  @Get('storage/usage')
  @Header('Cache-Control', 'no-store')
  @UseGuards(SessionGuard, FileListGuard)
  usage(@Req() req: OwnerRequest) {
    return this.files.usage(req.user.id);
  }

  @Get('files/trash')
  @Header('Cache-Control', 'no-store')
  @UseGuards(SessionGuard, FileListGuard)
  trash(@Req() req: OwnerRequest, @Query(TrashListQueryPipe) query: FileListQuery) {
    return this.files.trash(req.user.id, query);
  }

  @Delete('files/:fileId')
  @Header('Cache-Control', 'no-store')
  @UseGuards(OriginGuard, SessionGuard, FileListGuard)
  delete(@Req() req: OwnerRequest, @Param('fileId', FileIdPipe) id: string) {
    return this.files.delete(req.user.id, id, req.requestId);
  }

  @Post('files/:fileId/restore')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(OriginGuard, SessionGuard, FileListGuard)
  restore(@Req() req: OwnerRequest, @Param('fileId', FileIdPipe) id: string) {
    return this.files.restore(req.user.id, id, req.requestId);
  }

  @Post('files/:fileId/share-links')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @UseGuards(OriginGuard, SessionGuard, FileListGuard)
  createShare(@Req() req: OwnerRequest, @Param('fileId', FileIdPipe) id: string, @Body() body: unknown) {
    return this.files.createShare(req.user.id, id, shareExpiry(body), req.requestId);
  }

  @Get('shares/:token/details')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @UseGuards(PublicShareGuard)
  shareDetails(@Param('token') token: string) {
    return this.files.shareDetails(token);
  }

  @Get('shares/:token')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @UseGuards(PublicShareGuard)
  redeem(@Param('token') token: string) {
    return this.files.redeem(token);
  }
}
