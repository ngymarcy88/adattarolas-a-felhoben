/** Opaque objects are stored and downloaded without an inline media type. */
export const OPAQUE_FILE_MIME = 'application/octet-stream';
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm'] as const;
export type VideoMime = (typeof VIDEO_MIME_TYPES)[number];
export const INLINE_MIME_TYPES: readonly string[] = [...IMAGE_MIME_TYPES, ...VIDEO_MIME_TYPES];
export function isVideoMime(value: string): value is VideoMime {
  return (VIDEO_MIME_TYPES as readonly string[]).includes(value);
}
