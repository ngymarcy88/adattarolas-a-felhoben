import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { HttpMetrics } from '../src/common/middleware/http-metrics';

describe(HttpMetrics.name, () => {
  let metrics: HttpMetrics;
  let log: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    metrics = new HttpMetrics();
    metrics.onModuleInit();
  });

  afterEach(() => {
    metrics.onApplicationShutdown();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function track(method = 'GET', path = '/auth/me') {
    const response = Object.assign(new EventEmitter(), { statusCode: 200 });
    const next = jest.fn();
    metrics.middleware({ method, path } as Request, response as unknown as Response, next);
    expect(next).toHaveBeenCalledTimes(1);

    return {
      finish(status: number) {
        response.statusCode = status;
        response.emit('finish');
      },
      abort() {
        response.emit('close');
      },
    };
  }

  function result(index = 0) {
    return JSON.parse(log.mock.calls[index][0] as string);
  }

  it('uses the final status and counts each finished response once, including 4xx in the denominator', () => {
    track().finish(200);
    track().finish(401);
    const lateStatus = track();
    lateStatus.finish(503);
    lateStatus.finish(503);
    jest.advanceTimersByTime(60_000);

    expect(result()).toEqual({
      event: 'http_request_error_rate',
      completedRequests: 3,
      serverErrors: 1,
      errorRate: 1 / 3,
    });
  });

  it('excludes health checks, preflights and aborted responses from the sample', () => {
    track('GET', '/health').finish(200);
    track('HEAD', '/HEALTH/').finish(200);
    track('OPTIONS').finish(204);
    track().abort();
    jest.advanceTimersByTime(60_000);

    expect(log).not.toHaveBeenCalled();
  });

  it('clears each published window and flushes the partial window on shutdown', () => {
    track().finish(500);
    jest.advanceTimersByTime(60_000);
    jest.advanceTimersByTime(60_000);
    expect(log).toHaveBeenCalledTimes(1);

    track().finish(204);
    metrics.onApplicationShutdown();
    jest.advanceTimersByTime(60_000);

    expect(log).toHaveBeenCalledTimes(2);
    expect(result(1)).toMatchObject({ completedRequests: 1, serverErrors: 0, errorRate: 0 });
  });

  it('uses the 95th ranked successful duration and clears the latency window after reporting', () => {
    const requests = Array.from({ length: 20 }, () => track('GET', '/files'));
    jest.advanceTimersByTime(8);
    requests.slice(0, 19).forEach((request) => request.finish(200));
    jest.advanceTimersByTime(90);
    requests[19].finish(200);
    jest.advanceTimersByTime(60_000 - 98);

    expect(result(1)).toEqual({
      event: 'http_request_latency',
      route: '/api/v1/files',
      samples: 20,
      p95Ms: 8,
      overflowSamples: 0,
    });
    jest.advanceTimersByTime(60_000);
    expect(log).toHaveBeenCalledTimes(2);
  });

  it('uses fixed route templates and excludes failed, unfinished and non-GET traffic from latency', () => {
    const preview = track('GET', '/FILES/synthetic-file-identifier/preview-url/');
    const usage = track('GET', '/storage/usage');
    jest.advanceTimersByTime(3);
    preview.finish(200);
    usage.finish(200);
    track('GET', '/files').finish(401);
    track('GET', '/files').abort();
    track('POST', '/files').finish(201);
    track('GET', '/files/synthetic-file-identifier/download-url').finish(200);
    jest.advanceTimersByTime(60_000 - 3);

    expect(log).toHaveBeenCalledTimes(3);
    expect(result(0)).toMatchObject({ completedRequests: 5, serverErrors: 0 });
    expect(result(1)).toMatchObject({ route: '/api/v1/files/:fileId/preview-url', samples: 1, p95Ms: 3 });
    expect(result(2)).toMatchObject({ route: '/api/v1/storage/usage', samples: 1, p95Ms: 3 });
    expect(JSON.stringify(log.mock.calls)).not.toContain('synthetic-file-identifier');
  });

  it('reports an overflow instead of a misleading number when p95 exceeds the histogram limit', () => {
    const slow = track('GET', '/storage/usage');
    jest.advanceTimersByTime(10_001);
    slow.finish(200);
    jest.advanceTimersByTime(60_000 - 10_001);

    expect(result(1)).toMatchObject({ samples: 1, p95Ms: null, overflowSamples: 1 });
  });
});
