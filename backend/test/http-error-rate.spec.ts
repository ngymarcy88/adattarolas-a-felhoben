import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { HttpErrorRate } from '../src/common/middleware/http-error-rate';

describe(HttpErrorRate.name, () => {
  let metrics: HttpErrorRate;
  let log: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    metrics = new HttpErrorRate();
    metrics.onModuleInit();
  });

  afterEach(() => {
    metrics.onApplicationShutdown();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function track(method = 'GET', path = '/files') {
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
});
