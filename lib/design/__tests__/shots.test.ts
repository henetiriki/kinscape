import { describe, expect, it } from 'vitest';

import { shotFor } from '@ks/lib/design/shots.mts';

describe('shotFor', () => {
  it.each([
    ['map-phone', 392, 844, 2, false],
    ['sign-in-phone-error', 392, 844, 2, false],
    ['map-style-phone', 392, 844, 2, true],
    ['map-phone-landscape', 844, 392, 2, false],
    ['map-style', 1440, 900, 1, true],
    ['fuzzy-date-readings', 1440, 900, 1, true],
    ['draft-inferred-pin', 1440, 900, 1, true],
    ['draft-pin-row-no-place', 1440, 900, 1, true],
    ['draft-ocean-list', 1440, 900, 1, false],
    ['map-desktop', 1440, 900, 1, false],
  ])('%s', (name, width, height, scale, fullPage) => {
    expect(shotFor(name)).toEqual({ fullPage, height, scale, width });
  });
});
