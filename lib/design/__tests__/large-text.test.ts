import { describe, expect, it } from 'vitest';

import { verdictFor } from '@ks/lib/design/large-text.mts';

// NFR-05, NFR-06
describe('verdictFor', () => {
  it('fails a screen with problems, and names the screen, the width and each problem', () => {
    const result = verdictFor('people-list', 1440, ['a', 'b']);

    expect(result.ok).toBe(false);
    expect(result.text).toBe('people-list at 1440px fails at 200% text: a; b');
  });

  it('passes a screen with no problems', () => {
    expect(verdictFor('people-list', 392, [])).toEqual({
      ok: true,
      text: '',
    });
  });
});
