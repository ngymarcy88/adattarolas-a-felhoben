'use strict';

// Read only EXIF DateTimeOriginal. No traversal of arbitrary IFD pointers or other tags.
module.exports = function captureTime(exif) {
  if (!Buffer.isBuffer(exif) || exif.length < 8) return null;
  const prefix = exif.subarray(0, 6).equals(Buffer.from('Exif\0\0'));
  const tiff = prefix ? exif.subarray(6) : exif;
  if (tiff.length < 8) return null;
  const order = tiff.toString('ascii', 0, 2);
  if (order !== 'II' && order !== 'MM') return null;
  const u16 = (offset) => (order === 'II' ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset));
  const u32 = (offset) => (order === 'II' ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset));
  if (u16(2) !== 42) return null;
  function entry(ifd, tag) {
    if (ifd < 8 || ifd > tiff.length - 2) return null;
    const count = u16(ifd);
    if (count > 512 || count * 12 > tiff.length - ifd - 2) return null;
    let found = null;
    for (let n = 0; n < count; n++) {
      const offset = ifd + 2 + n * 12;
      if (u16(offset) !== tag) continue;
      if (found !== null) return null;
      found = offset;
    }
    return found;
  }
  const pointer = entry(u32(4), 0x8769);
  if (pointer === null || u16(pointer + 2) !== 4 || u32(pointer + 4) !== 1) return null;
  const original = entry(u32(pointer + 8), 0x9003);
  if (original === null || u16(original + 2) !== 2 || u32(original + 4) !== 20) return null;
  const start = u32(original + 8);
  if (start < 8 || start > tiff.length - 20 || tiff[start + 19] !== 0) return null;
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(tiff.toString('latin1', start, start + 19));
  if (!match || match[1] === '0000') return null;
  const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}`;
  const date = new Date(iso + 'Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 19) === iso ? iso : null;
};
