export const OPAQUE_FILE_MIME = 'application/octet-stream';
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm'] as const;
export function isVideoMime(value: string): value is (typeof VIDEO_MIME_TYPES)[number] {
  return (VIDEO_MIME_TYPES as readonly string[]).includes(value);
}
