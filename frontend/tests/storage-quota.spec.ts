import { expect, it } from 'vitest';
import { calculateQuotaRatios } from '../src/storage-quota';

it.each([
  ['partly used and reserved', 25, 50, 100, { used: 0.25, reserved: 0.5, free: 0.25 }],
  ['empty', 0, 0, 100, { used: 0, reserved: 0, free: 1 }],
  ['full', 75, 25, 100, { used: 0.75, reserved: 0.25, free: 0 }],
  ['zero quota', 0, 0, 0, { used: 0, reserved: 0, free: 0 }],
  ['reservation exceeds available space', 75, 50, 100, { used: 0.75, reserved: 0.25, free: 0 }],
  ['usage exceeds quota', 125, 10, 100, { used: 1, reserved: 0, free: 0 }],
] as const)('calculates quota ratios for %s storage', (_case, used, reserved, limit, expected) => {
  expect(
    calculateQuotaRatios({
      usedStorageBytes: used,
      reservedStorageBytes: reserved,
      storageLimitBytes: limit,
    }),
  ).toEqual(expected);
});
