import { spawn, type ChildProcess, type SpawnOptions } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import sharp from 'sharp';
import { detectImageMime } from '../files/image-signature';
import { PROCESSOR_ERROR_CODES, ProcessorError, type ProcessorErrorCode } from './processor-error';
import type { ArtifactProcessorResult, Processor, ProcessorResult } from './processor.interface';
import profile from './thumbnail-policy.json';
import { assertWebpOutput } from './webp-output';

export interface ThumbnailResult extends ArtifactProcessorResult {
  readonly mimeType: 'image/webp';
  readonly width: number;
  readonly height: number;
  readonly selectedFrame: 0;
}
type SpawnDecoder = (file: string, args: string[], options: SpawnOptions) => ChildProcess;
type Dependencies = { spawn?: SpawnDecoder; now?: () => number };
const versions = Object.freeze(
  Object.fromEntries(Object.entries(sharp.versions).sort(([a], [b]) => a.localeCompare(b))),
);
const policy = Object.freeze({ ...profile, supportedMimeTypes: Object.freeze([...profile.supportedMimeTypes]) });
const fingerprint = createHash('sha256')
  .update(JSON.stringify({ policy, versions, platform: process.platform, arch: process.arch }))
  .digest('hex');
const errors = new Set<string>(PROCESSOR_ERROR_CODES);

/** Scheduling reads the same version/build identity without constructing or invoking a decoder. */
export const thumbnailProcessingPolicy = Object.freeze({
  key: policy.key,
  version: policy.version,
  implementationFingerprint: fingerprint,
  supportedMimeTypes: policy.supportedMimeTypes,
});
export const imageMetadataPolicy = Object.freeze({
  ...thumbnailProcessingPolicy,
  key: 'image-metadata',
  implementationFingerprint: createHash('sha256')
    .update(fingerprint + ':image-metadata@1.0.0')
    .digest('hex'),
});

export interface ImageMetadataResult extends ProcessorResult {
  readonly kind: 'metadata';
  readonly width: number;
  readonly height: number;
  readonly capturedAt: string | null;
}

export function validImageMetadata(value: { width: unknown; height: unknown; capturedAt: unknown }): boolean {
  const { width, height, capturedAt } = value;
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > policy.maxInputDimension ||
    height > policy.maxInputDimension ||
    width * height > policy.maxInputPixels
  )
    return false;
  if (capturedAt === null) return true;
  if (
    typeof capturedAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(capturedAt) ||
    capturedAt.startsWith('0000')
  )
    return false;
  const date = new Date(capturedAt + 'Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 19) === capturedAt;
}

/** Explicit, stateless binary transformation. Not registered in Nest and never started by confirm. */
abstract class ImageDecoder<Result extends ProcessorResult> implements Processor<Result> {
  abstract readonly key: string;
  abstract readonly version: string;
  abstract readonly outputKind: string;
  abstract readonly implementationFingerprint: string;
  readonly supportedMimeTypes = policy.supportedMimeTypes;
  readonly limits = policy;
  readonly libraryVersions = versions;
  private active = false;
  private readonly start: SpawnDecoder;
  private readonly now: () => number;
  constructor(dependencies: Dependencies = {}) {
    this.start = dependencies.spawn ?? spawn;
    this.now = dependencies.now ?? (() => performance.now());
  }

  protected sealPolicy(): void {
    for (const name of [
      'key',
      'version',
      'outputKind',
      'supportedMimeTypes',
      'implementationFingerprint',
      'limits',
      'libraryVersions',
    ] as const) {
      Object.defineProperty(this, name, { value: this[name], enumerable: true, writable: false, configurable: false });
    }
  }
  async process(inputBytes: Uint8Array, detectedMimeType: string, signal?: AbortSignal): Promise<Result> {
    if (signal?.aborted) throw new ProcessorError('PROCESSOR_ABORTED');
    if (!(inputBytes instanceof Uint8Array) || !inputBytes.byteLength)
      throw new ProcessorError('PROCESSOR_INPUT_INVALID');
    if (inputBytes.byteLength > policy.maxInputBytes) throw new ProcessorError('PROCESSOR_INPUT_LIMIT');
    if (!this.supportedMimeTypes.includes(detectedMimeType)) throw new ProcessorError('PROCESSOR_INPUT_UNSUPPORTED');
    if (this.active) throw new ProcessorError('PROCESSOR_RESOURCE_LIMIT');
    // Snapshot before await/stdin buffering so callers cannot change the data being decoded.
    const bytes = Buffer.from(inputBytes);
    const actual = detectImageMime(bytes.subarray(0, 16));
    if (!actual) throw new ProcessorError('PROCESSOR_INPUT_UNSUPPORTED');
    if (actual !== detectedMimeType) throw new ProcessorError('PROCESSOR_INPUT_INVALID');
    this.active = true;
    try {
      return await this.decode(bytes, detectedMimeType, signal);
    } finally {
      this.active = false;
    }
  }

  private decode(bytes: Buffer, mimeType: string, signal?: AbortSignal): Promise<Result> {
    return new Promise((resolve, reject) => {
      const deadline = this.now() + policy.wallTimeoutMs;
      let child: ChildProcess;
      try {
        const args = ['--max-old-space-size=128', join(__dirname, 'thumbnail-child.cjs')];
        if (this.key === imageMetadataPolicy.key) args.push(this.key);
        child = this.start(process.execPath, args, {
          stdio: ['pipe', 'pipe', 'ignore'],
          windowsHide: true,
          // Deliberately do not inherit application secrets, NODE_OPTIONS or user loader options.
          env: { PATH: dirname(process.execPath), UV_THREADPOOL_SIZE: '1', VIPS_CONCURRENCY: '1' },
        });
      } catch {
        reject(new ProcessorError('PROCESSOR_INTERNAL_ERROR'));
        return;
      }
      let failure: ProcessorError | undefined;
      let settled = false;
      const buffer = Buffer.alloc(policy.maxHeaderBytes + 1 + policy.maxOutputBytes);
      let length = 0;
      const closeInput = () => {
        child.stdin?.destroy();
      };
      const fail = (code: ProcessorErrorCode) => {
        failure ??= new ProcessorError(code);
        closeInput();
        child.stdout?.destroy();
        // Rejection is delayed until close: the killed decoder must have exited before reuse.
        try {
          child.kill('SIGKILL');
        } catch {
          /* close/error owns the final result */
        }
      };
      const expired = () => {
        if (this.now() >= deadline) {
          fail('PROCESSOR_TIMEOUT');
          return true;
        }
        return false;
      };
      const abort = () => fail('PROCESSOR_ABORTED');
      const timer = setTimeout(() => fail('PROCESSOR_TIMEOUT'), policy.wallTimeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        closeInput();
        child.stdout?.destroy();
      };
      const finish = (code: number | null, killedBy: NodeJS.Signals | null) => {
        if (settled) return;
        settled = true;
        if (!failure && (signal?.aborted || this.now() >= deadline))
          failure = new ProcessorError(signal?.aborted ? 'PROCESSOR_ABORTED' : 'PROCESSOR_TIMEOUT');
        cleanup();
        if (failure) {
          reject(failure);
          return;
        }
        if (killedBy) {
          reject(new ProcessorError('PROCESSOR_RESOURCE_LIMIT'));
          return;
        }
        try {
          resolve(this.parseOutput(buffer.subarray(0, length), code));
        } catch (error) {
          reject(error instanceof ProcessorError ? error : new ProcessorError('PROCESSOR_INTERNAL_ERROR'));
        }
      };
      child.once('error', () => {
        failure ??= new ProcessorError('PROCESSOR_INTERNAL_ERROR');
      });
      child.once('close', finish);
      child.stdout?.on('data', (chunk: unknown) => {
        if (failure || expired()) return;
        if (!(chunk instanceof Uint8Array) || chunk.byteLength > buffer.length - length) {
          fail('PROCESSOR_OUTPUT_LIMIT');
          return;
        }
        buffer.set(chunk, length);
        length += chunk.byteLength;
        const newline = buffer.subarray(0, length).indexOf(10);
        if ((newline < 0 && length > policy.maxHeaderBytes) || newline > policy.maxHeaderBytes)
          fail('PROCESSOR_INTERNAL_ERROR');
      });
      child.stdout?.once('error', () => {
        if (!failure) fail('PROCESSOR_INTERNAL_ERROR');
      });
      // EPIPE can simply mean the decoder returned a controlled input error early.
      child.stdin?.on('error', () => {});
      signal?.addEventListener('abort', abort, { once: true });
      if (!child.stdin || !child.stdout) {
        fail('PROCESSOR_INTERNAL_ERROR');
        return;
      }
      if (signal?.aborted) {
        abort();
        return;
      }
      if (expired()) return;
      try {
        child.stdin.write(JSON.stringify({ mimeType, sizeBytes: bytes.length }) + '\n');
        child.stdin.end(bytes);
      } catch {
        fail('PROCESSOR_INTERNAL_ERROR');
      }
    });
  }

  private parseOutput(output: Buffer, exitCode: number | null): Result {
    const newline = output.indexOf(10);
    if (newline < 0 || newline > policy.maxHeaderBytes) throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
    let meta: Record<string, unknown>;
    try {
      meta = JSON.parse(output.subarray(0, newline).toString('utf8'));
    } catch {
      throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
    }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
    if (meta.ok === false) {
      if (
        exitCode !== 1 ||
        Object.keys(meta).length !== 2 ||
        !errors.has(String(meta.code)) ||
        output.length !== newline + 1
      )
        throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
      throw new ProcessorError(meta.code as ProcessorErrorCode);
    }
    if (exitCode !== 0 || meta.ok !== true) throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
    return this.parseSuccess(meta, output.subarray(newline + 1));
  }
  protected abstract parseSuccess(meta: Record<string, unknown>, data: Buffer): Result;
}

export class ThumbnailProcessor extends ImageDecoder<ThumbnailResult> {
  readonly key = policy.key;
  readonly version = policy.version;
  readonly outputKind = policy.outputKind;
  readonly implementationFingerprint = fingerprint;
  constructor(dependencies: Dependencies = {}) {
    super(dependencies);
    this.sealPolicy();
  }

  protected parseSuccess(meta: Record<string, unknown>, data: Buffer): ThumbnailResult {
    const fields = [
      'ok',
      'mimeType',
      'sizeBytes',
      'width',
      'height',
      'sha256',
      'selectedFrame',
      'implementationFingerprint',
    ];
    if (
      Object.keys(meta).length !== fields.length ||
      fields.some((field) => !Object.hasOwn(meta, field)) ||
      meta.mimeType !== 'image/webp' ||
      meta.implementationFingerprint !== this.implementationFingerprint ||
      meta.sizeBytes !== data.length ||
      data.length < 12 ||
      data.length > policy.maxOutputBytes ||
      !Number.isSafeInteger(meta.width) ||
      Number(meta.width) < 1 ||
      Number(meta.width) > policy.width ||
      !Number.isSafeInteger(meta.height) ||
      Number(meta.height) < 1 ||
      Number(meta.height) > policy.height ||
      meta.selectedFrame !== 0 ||
      data.toString('ascii', 0, 4) !== 'RIFF' ||
      data.toString('ascii', 8, 12) !== 'WEBP' ||
      data.readUInt32LE(4) + 8 !== data.length ||
      meta.sha256 !== createHash('sha256').update(data).digest('hex')
    )
      throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
    assertWebpOutput(data, Number(meta.width), Number(meta.height));
    return {
      kind: 'artifact',
      bytes: Buffer.from(data),
      mimeType: 'image/webp',
      sizeBytes: data.length,
      width: Number(meta.width),
      height: Number(meta.height),
      sha256: String(meta.sha256),
      selectedFrame: 0,
      implementationFingerprint: this.implementationFingerprint,
    };
  }
}

export class ImageMetadataProcessor extends ImageDecoder<ImageMetadataResult> {
  readonly key = imageMetadataPolicy.key;
  readonly version = imageMetadataPolicy.version;
  readonly outputKind = 'image-metadata';
  readonly implementationFingerprint = imageMetadataPolicy.implementationFingerprint;
  constructor(dependencies: Dependencies = {}) {
    super(dependencies);
    this.sealPolicy();
  }

  protected parseSuccess(meta: Record<string, unknown>, data: Buffer): ImageMetadataResult {
    const { width, height, capturedAt } = meta;
    if (data.length || Object.keys(meta).length !== 4 || !validImageMetadata({ width, height, capturedAt })) {
      throw new ProcessorError('PROCESSOR_INTERNAL_ERROR');
    }
    return {
      kind: 'metadata',
      width: Number(width),
      height: Number(height),
      capturedAt: typeof capturedAt === 'string' ? capturedAt : null,
      implementationFingerprint: this.implementationFingerprint,
    };
  }
}
