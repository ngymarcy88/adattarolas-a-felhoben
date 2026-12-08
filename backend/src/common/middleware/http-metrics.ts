import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const REPORT_INTERVAL_MS = 60_000;
const LATENCY_LIMIT_MS = 10_000;
const LATENCY_OVERFLOW = LATENCY_LIMIT_MS + 1;
const LIST_ROUTE = '/api/v1/files';
const USAGE_ROUTE = '/api/v1/storage/usage';
const PREVIEW_ROUTE = '/api/v1/files/:fileId/preview-url';
type LatencyRoute = typeof LIST_ROUTE | typeof USAGE_ROUTE | typeof PREVIEW_ROUTE;

function latencyRoute(method: string, path: string): LatencyRoute | undefined {
  if (method !== 'GET') return undefined;
  const normalized = path.toLowerCase().replace(/\/$/, '');
  if (normalized === '/files') return LIST_ROUTE;
  if (normalized === '/storage/usage') return USAGE_ROUTE;
  if (/^\/files\/[^/]+\/preview-url$/.test(normalized)) return PREVIEW_ROUTE;
  return undefined;
}

class LatencyWindow {
  private readonly counts = new Uint32Array(LATENCY_OVERFLOW + 1);
  private samples = 0;

  record(elapsedMs: number): void {
    this.counts[Math.min(Math.ceil(elapsedMs), LATENCY_OVERFLOW)]++;
    this.samples++;
  }

  summary() {
    let remainingRank = Math.ceil((this.samples * 95) / 100);
    const bucket = this.counts.findIndex((count) => (remainingRank -= count) <= 0);
    return {
      samples: this.samples,
      p95Ms: bucket === LATENCY_OVERFLOW ? null : bucket,
      overflowSamples: this.counts[LATENCY_OVERFLOW],
    };
  }
}

@Injectable()
export class HttpMetrics implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(HttpMetrics.name);
  private readonly latency = new Map<LatencyRoute, LatencyWindow>();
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
    const path = request.path;
    if (request.method !== 'OPTIONS' && !/^\/health\/?$/i.test(path)) {
      const route = latencyRoute(request.method, path);
      const startedAt = route === undefined ? 0 : performance.now();
      response.once('finish', () => {
        this.completedRequests++;
        const status = response.statusCode;
        if (status >= 500 && status < 600) this.serverErrors++;
        if (route !== undefined && status >= 200 && status < 300) {
          this.recordLatency(route, performance.now() - startedAt);
        }
      });
    }
    next();
  };

  private recordLatency(route: LatencyRoute, elapsedMs: number): void {
    let window = this.latency.get(route);
    if (!window) {
      window = new LatencyWindow();
      this.latency.set(route, window);
    }
    window.record(elapsedMs);
  }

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
    for (const [route, window] of this.latency) {
      this.logger.log(JSON.stringify({ event: 'http_request_latency', route, ...window.summary() }));
    }
    this.completedRequests = 0;
    this.serverErrors = 0;
    this.latency.clear();
  }
}
