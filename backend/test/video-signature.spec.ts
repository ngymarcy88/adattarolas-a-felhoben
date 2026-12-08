import { videoSignature } from '../src/files/video-signature';

function box(kind: string, ...payload: Buffer[]) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + payload.reduce((n, part) => n + part.length, 0));
  header.write(kind, 4, 'ascii');
  return Buffer.concat([header, ...payload]);
}
const brand = box('ftyp', Buffer.from('isom'), Buffer.alloc(4), Buffer.from('mp42'));
const media = box('mdat', Buffer.alloc(21, 1));
const movie = (handler: string) =>
  box('moov', box('trak', box('mdia', box('hdlr', Buffer.alloc(8), Buffer.from(handler)))));
// EBML DocType + Segment containing Tracks / TrackEntry / TrackType and an opaque Cluster.
const webm = (track: number, container = 'webm') =>
  Buffer.concat([
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x83 + container.length, 0x42, 0x82, 0x80 + container.length]),
    Buffer.from(container),
    Buffer.from([
      0x18,
      0x53,
      0x80,
      0x67,
      0xff,
      0x16,
      0x54,
      0xae,
      0x6b,
      0x85,
      0xae,
      0x83,
      0x83,
      0x81,
      track,
      0x1f,
      0x43,
      0xb6,
      0x75,
      0x81,
      0x01,
    ]),
  ]);

function verify(mime: 'video/mp4' | 'video/webm', bytes: Buffer, stride = bytes.length) {
  const parser = videoSignature(mime, bytes.length);
  for (let offset = 0; offset < bytes.length; offset += stride) parser.push(bytes.subarray(offset, offset + stride));
  return parser.valid();
}

it.each([1, 7, 16, 4096])('identifies an MP4 video with trailing moov and %i-byte chunks', (stride) => {
  expect(verify('video/mp4', Buffer.concat([brand, media, movie('vide')]), stride)).toBe(true);
});
it('rejects audio-only or truncated MP4 and a bare brand box', () => {
  expect(verify('video/mp4', Buffer.concat([brand, media, movie('soun')]))).toBe(false);
  expect(verify('video/mp4', Buffer.concat([brand, media, movie('vide').subarray(0, -1)]))).toBe(false);
  expect(verify('video/mp4', brand)).toBe(false);
});
it('requires a WebM DocType, a video track, and a Cluster', () => {
  expect(verify('video/webm', webm(1), 2)).toBe(true);
  expect(verify('video/webm', webm(2))).toBe(false);
  expect(verify('video/webm', webm(1, 'matroska'))).toBe(false);
  expect(verify('video/webm', webm(1).subarray(0, -1))).toBe(false);
  expect(verify('video/webm', Buffer.from('<html>'))).toBe(false);
});
