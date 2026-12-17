const formatter = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 });
export function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return formatter.format(bytes / 1024 ** 3) + ' GiB';
  if (bytes >= 1024 ** 2) return formatter.format(bytes / 1024 ** 2) + ' MiB';
  if (bytes >= 1024) return formatter.format(bytes / 1024) + ' KiB';
  return formatter.format(bytes) + ' B';
}
