import { describe, expect, it } from 'vitest';

// Scratch check for C1466. Do not merge. Each test adds one to a shared counter and expects its own
// position, so only the file order passes. A shuffle passes all five with a chance of 1 in 120.
describe('a deliberately order-dependent file', () => {
  let counter = 0;

  it.each([1, 2, 3, 4, 5])('is test number %i', position => {
    counter += 1;

    expect(counter).toBe(position);
  });
});
