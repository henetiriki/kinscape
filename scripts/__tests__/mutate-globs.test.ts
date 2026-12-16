import { describe, expect, it } from 'vitest';

import { splitGlobs } from '@ks/scripts/mutate-globs.mts';

describe('splitGlobs', () => {
  it.each([
    ['', []],
    ['   ', []],
    ['lib/domain/**', ['lib/domain/**']],
    [
      'lib/domain/pins/**,lib/domain/map/**',
      ['lib/domain/pins/**', 'lib/domain/map/**'],
    ],
    [' a/** , b/** ,, c/** ', ['a/**', 'b/**', 'c/**']],
  ])(
    'splits "%s" at each comma, trims each glob and drops empty ones',
    (text, globs) => {
      expect(splitGlobs(text)).toEqual(globs);
    }
  );

  it('splits a comma inside braces too, so a scope has no braces', () => {
    expect(splitGlobs('lib/**/*.{ts,tsx}')).toEqual(['lib/**/*.{ts', 'tsx}']);
  });
});
