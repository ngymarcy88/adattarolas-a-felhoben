import { expect, it } from 'vitest';

it('fails deliberately to verify the unit-test gate', () => {
  expect(false).toBe(true);
});
