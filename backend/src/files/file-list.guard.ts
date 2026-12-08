import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/session.guard';
import { ApiError } from '../common/errors/api-error';

/** Single-process, bounded, per-authenticated-user window; independent of upload limits. */
@Injectable()
export class FileListGuard implements CanActivate {
  private readonly windows = new Map<string, { count: number; until: number }>();
  protected key(request: Request) {
    return (request as AuthenticatedRequest).user.id;
  }
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const id = this.key(http.getRequest<Request>());
    const now = Date.now();
    const deny = (until: number): never => {
      http.getResponse<Response>().setHeader('Retry-After', String(Math.max(1, Math.ceil((until - now) / 1000))));
      throw new ApiError('RATE_LIMITED');
    };
    let window = this.windows.get(id);
    if (window && now >= window.until) {
      this.windows.delete(id);
      window = undefined;
    }
    if (!window) {
      if (this.windows.size >= 4096) {
        for (const [key, entry] of this.windows) if (now >= entry.until) this.windows.delete(key);
        if (this.windows.size >= 4096)
          return deny(Math.min(...Array.from(this.windows.values(), (entry) => entry.until)));
      }
      window = { count: 0, until: now + 60_000 };
      this.windows.set(id, window);
    }
    if (window.count >= 60) return deny(window.until);
    window.count++;
    return true;
  }
}

@Injectable()
export class PublicShareGuard extends FileListGuard {
  protected override key(request: Request) {
    return request.socket.remoteAddress ?? 'unknown';
  }
}
