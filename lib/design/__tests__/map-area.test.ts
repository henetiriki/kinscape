import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { DtcgTree } from '@ks/lib/design/types.ts';

import { ratioOf } from '@ks/lib/design/contrast.mts';
import { resolvedText } from '@ks/lib/design/dtcg.mts';
import { MINIMUM } from '@ks/lib/design/roles.mts';

const raw = JSON.parse(
  readFileSync('design/kinscape.tokens.json', 'utf8')
) as DtcgTree;
const polities = Object.keys((raw.map as DtcgTree).polity as DtcgTree);
const grounds = [
  'map.land',
  'map.area.fill',
  ...polities.map(id => `map.polity.${id}`),
];

describe('the look of an approximate area', () => {
  // NFR-06 BND-10
  it.each(grounds)('shows the line and the label on %s', ground => {
    expect(ratioOf(raw, 'map.area.colour', ground)).toBeGreaterThanOrEqual(
      MINIMUM.border!
    );
    expect(ratioOf(raw, 'map.area.label', ground)).toBeGreaterThanOrEqual(
      MINIMUM.text!
    );
  });

  it('keeps the gap between two dots wider than a dot', () => {
    expect(Number(resolvedText(raw, 'map.area.dot-gap'))).toBeGreaterThan(2);
  });

  // BND-10 NFR-06
  it('draws the line no heavier than a district line', () => {
    expect(Number(resolvedText(raw, 'map.area.width'))).toBeLessThanOrEqual(
      Number(resolvedText(raw, 'map.district.width'))
    );
  });
});

describe('the look of a district', () => {
  // NFR-06 BND-05
  it.each(grounds)('shows the line and the name on %s', ground => {
    expect(ratioOf(raw, 'map.district.colour', ground)).toBeGreaterThanOrEqual(
      MINIMUM.border!
    );
    expect(
      ratioOf(raw, 'map.district-label.colour', ground)
    ).toBeGreaterThanOrEqual(MINIMUM.text!);
  });
});
