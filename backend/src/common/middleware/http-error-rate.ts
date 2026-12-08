import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const REPORT_INTERVAL_MS = 60_000;

@Injectable()
export class HttpErrorRate implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(HttpErrorRate.name);
  private timer?: ReturnType<typeof setInterval>;
  private completedRequests = 0;
  private serverErrors = 0;

  onModuleInit(): void {
    this.timer = setInterval(() => this.report(), REPORT_INTERVAL_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
    this.report();
  }

  readonly middleware = (request: Request, response: Response, next: NextFunction): void => {
    // The middleware is mounted below the API prefix, so request.path is relative to that prefix.
    if (request.method !== 'OPTIONS' && !/^\/health\/?$/i.test(request.path)) {
      response.once('finish', () => {
        this.completedRequests++;
        if (response.statusCode >= 500 && response.statusCode < 600) this.serverErrors++;
      });
    }
    next();
  };

  private report(): void {
    if (this.completedRequests === 0) return;

    this.logger.log(
      JSON.stringify({
        event: 'http_request_error_rate',
        completedRequests: this.completedRequests,
        serverErrors: this.serverErrors,
        errorRate: this.serverErrors / this.completedRequests,
      }),
    );
    this.completedRequests = 0;
    this.serverErrors = 0;
  }
}
