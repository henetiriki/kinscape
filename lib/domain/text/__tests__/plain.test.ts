import { describe, expect, it } from 'vitest';

import { plain } from '@ks/lib/domain/text/plain.mts';

// PPL-02
describe('plain', () => {
  it('writes in lower case', () => {
    expect(plain('VAN Der Merwe')).toBe('van der merwe');
  });

  it('drops accents', () => {
    expect(plain('Éloff André')).toBe('eloff andre');
  });

  it('keeps one space between words and trims the ends', () => {
    expect(plain('  du \t Toit\n')).toBe('du toit');
  });
});
