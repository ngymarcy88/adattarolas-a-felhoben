import type { StorageUsage } from './api/file-lifecycle';

type QuotaCounters = Pick<StorageUsage, 'usedStorageBytes' | 'reservedStorageBytes' | 'storageLimitBytes'>;

export function calculateQuotaRatios({ usedStorageBytes, reservedStorageBytes, storageLimitBytes }: QuotaCounters) {
  if (storageLimitBytes === 0) return { used: 0, reserved: 0, free: 0 };

  const used = Math.min(usedStorageBytes, storageLimitBytes);
  const remaining = storageLimitBytes - used;
  const reserved = Math.min(reservedStorageBytes, remaining);

  return {
    used: used / storageLimitBytes,
    reserved: reserved / storageLimitBytes,
    free: (remaining - reserved) / storageLimitBytes,
  };
}
