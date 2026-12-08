import type { VideoMime } from './file-content-type';

const mp4Brands = new Set(['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1']);
const maxMovieBytes = 1024 * 1024;
const maxWebmPrefix = 256 * 1024;

function boxHeader(bytes: Buffer, offset: number, end: number) {
  const short = bytes.readUInt32BE(offset);
  const headerSize = short === 1 ? 16 : 8;
  const size = short === 1 ? Number(bytes.readBigUInt64BE(offset + 8)) : short || end - offset;
  return { kind: bytes.toString('latin1', offset + 4, offset + 8), headerSize, size };
}

function* boxes(bytes: Buffer) {
  for (let offset = 0; offset + 8 <= bytes.length;) {
    if (bytes.readUInt32BE(offset) === 1 && offset + 16 > bytes.length) return;
    const { kind, headerSize, size } = boxHeader(bytes, offset, bytes.length);
    if (size < headerSize || size > bytes.length - offset) return;
    yield { kind, data: bytes.subarray(offset + headerSize, offset + size) };
    offset += size;
  }
}

function mp4VideoTrack(movie: Buffer): boolean {
  for (const track of boxes(movie)) {
    if (track.kind !== 'trak') continue;
    for (const media of boxes(track.data)) {
      if (media.kind !== 'mdia') continue;
      for (const handler of boxes(media.data)) {
        if (handler.kind === 'hdlr' && handler.data.length >= 12 && handler.data.toString('latin1', 8, 12) === 'vide')
          return true;
      }
    }
  }
  return false;
}

/** Skip media payloads while retaining bounded top-level metadata. Handles moov after mdat. */
class Mp4Signature {
  private readonly header = Buffer.alloc(16);
  private headerBytes = 0;
  private offset = 0;
  private remaining = 0;
  private kind = '';
  private data?: Buffer;
  private dataBytes = 0;
  private brand = false;
  private movie = false;
  private media = false;
  private invalid = false;

  constructor(private readonly fileSize: number) {}

  push(chunk: Uint8Array) {
    for (let index = 0; index < chunk.length && !this.invalid;) {
      if (this.remaining === 0) {
        const headerSize = this.headerBytes >= 8 && this.header.readUInt32BE(0) === 1 ? 16 : 8;
        const count = Math.min(headerSize - this.headerBytes, chunk.length - index);
        this.header.set(chunk.subarray(index, index + count), this.headerBytes);
        index += count;
        this.headerBytes += count;
        if (this.headerBytes < 8 || (this.header.readUInt32BE(0) === 1 && this.headerBytes < 16)) continue;
        const { kind, size, headerSize: used } = boxHeader(this.header, 0, this.fileSize - this.offset);
        if (
          size < used ||
          size > this.fileSize - this.offset ||
          (kind === 'ftyp' && (size - used < 8 || size - used > 4096 || (size - used) % 4 !== 0)) ||
          (kind === 'moov' && size - used > maxMovieBytes)
        ) {
          this.invalid = true;
          return;
        }
        this.kind = kind;
        this.remaining = size - used;
        this.offset += size;
        this.headerBytes = 0;
        this.dataBytes = 0;
        this.data = kind === 'ftyp' || kind === 'moov' ? Buffer.alloc(this.remaining) : undefined;
        if (kind === 'mdat' && this.remaining > 0) this.media = true;
      }
      const count = Math.min(this.remaining, chunk.length - index);
      this.data?.set(chunk.subarray(index, index + count), this.dataBytes);
      this.dataBytes += count;
      index += count;
      this.remaining -= count;
      if (this.remaining === 0 && this.data) {
        if (this.kind === 'ftyp') this.brand = this.isMp4Brand(this.data);
        if (this.kind === 'moov') this.movie = mp4VideoTrack(this.data);
        this.data = undefined;
      }
    }
  }

  private isMp4Brand(bytes: Buffer) {
    if (mp4Brands.has(bytes.toString('latin1', 0, 4))) return true;
    for (let offset = 8; offset < bytes.length; offset += 4) {
      if (mp4Brands.has(bytes.toString('latin1', offset, offset + 4))) return true;
    }
    return false;
  }

  valid() {
    return (
      !this.invalid &&
      this.headerBytes === 0 &&
      this.remaining === 0 &&
      this.offset === this.fileSize &&
      this.brand &&
      this.movie &&
      this.media
    );
  }
}

function vint(bytes: Buffer, offset: number, stripMarker: boolean) {
  const first = bytes[offset];
  if (!first) return null;
  let marker = 0x80;
  let length = 1;
  while (!(first & marker)) {
    marker >>= 1;
    length++;
  }
  if (offset + length > bytes.length || (!stripMarker && length > 4)) return null;
  let value = BigInt(stripMarker ? first & (marker - 1) : first);
  for (let n = 1; n < length; n++) value = (value << 8n) | BigInt(bytes[offset + n]!);
  const unknown = stripMarker && value === (1n << BigInt(7 * length)) - 1n;
  return { value: Number(value), length, unknown };
}

function element(bytes: Buffer, offset: number) {
  const id = vint(bytes, offset, false);
  if (!id) return null;
  const size = vint(bytes, offset + id.length, true);
  if (!size) return null;
  const start = offset + id.length + size.length;
  return { id: id.value, start, end: size.unknown ? Infinity : start + size.value };
}

function* elements(bytes: Buffer) {
  for (let offset = 0; offset < bytes.length;) {
    const item = element(bytes, offset);
    if (!item || item.end > bytes.length) return;
    yield { id: item.id, data: bytes.subarray(item.start, item.end) };
    offset = item.end;
  }
}

function webmVideoTrack(bytes: Buffer, fileSize: number) {
  const header = element(bytes, 0);
  if (!header || header.id !== 0x1a45dfa3 || header.end > bytes.length) return false;
  let webm = false;
  for (const field of elements(bytes.subarray(header.start, header.end))) {
    if (field.id === 0x4282 && field.data.equals(Buffer.from('webm'))) webm = true;
  }
  if (!webm) return false;
  const segment = element(bytes, header.end);
  if (!segment || segment.id !== 0x18538067 || (segment.end !== Infinity && segment.end > fileSize)) return false;
  const end = Math.min(segment.end, bytes.length);
  let video = false;
  for (let offset = segment.start; offset < end;) {
    const item = element(bytes, offset);
    if (!item || (item.end !== Infinity && item.end > Math.min(fileSize, segment.end))) return false;
    if (item.id === 0x1f43b675) return video && item.end > item.start && item.start < fileSize;
    if (item.end > end) return false;
    if (item.id === 0x1654ae6b) {
      for (const track of elements(bytes.subarray(item.start, item.end))) {
        if (track.id !== 0xae) continue;
        for (const field of elements(track.data)) {
          if (field.id === 0x83 && field.data.equals(Buffer.from([1]))) video = true;
        }
      }
    }
    offset = item.end;
  }
  return false;
}

/** Container and video-track recognition, without decoding untrusted media. */
export function videoSignature(mime: VideoMime, fileSize: number) {
  if (mime === 'video/mp4') return new Mp4Signature(fileSize);
  const prefix = Buffer.alloc(Math.min(fileSize, maxWebmPrefix));
  let filled = 0;
  return {
    push(chunk: Uint8Array) {
      const count = Math.min(chunk.length, prefix.length - filled);
      prefix.set(chunk.subarray(0, count), filled);
      filled += count;
    },
    valid: () => webmVideoTrack(prefix.subarray(0, filled), fileSize),
  };
}
