import { describe, expect, it } from 'vitest';

import { inMaxBounds } from '@ks/lib/domain/map/view.mts';
import { PLACE_PRECISIONS } from '@ks/lib/domain/places/schemas.mts';
import { fakeLookup } from '@ks/server/lookup/fake-lookup.mts';

// PIN-01
describe('fakeLookup', () => {
  it('gives the farm for "Example Farm" with any case and spaces', async () => {
    const result = await fakeLookup().find('  EXAMPLE farm ');

    expect(result.ok && result.value).toEqual([
      expect.objectContaining({ name: 'Example Farm', precision: 'farm' }),
    ]);
  });

  it('gives the five rows of the lookup boards for "Graaff-Reinet"', async () => {
    const result = await fakeLookup().find('graaff-reinet');

    expect(
      result.ok && result.value.map(item => [item.name, item.precision])
    ).toEqual([
      ['Graaff-Reinet', 'town'],
      ['Graaff-Reinet Heights', 'suburb'],
      ['Graaff-Reinet Road', 'street'],
      ['Graaff-Reinet Station', 'building'],
      ['Graaff-Reinet district', 'district'],
    ]);
    expect(result.ok && result.value.map(item => item.town)).toEqual([
      'Graaff-Reinet',
      'Graaff-Reinet',
      'Aberdeen',
      'Graaff-Reinet',
      undefined,
    ]);
  });

  it('keeps each point inside the map bounds and each precision valid', async () => {
    for (const address of ['Example Farm', 'Graaff-Reinet']) {
      const result = await fakeLookup().find(address);

      for (const item of result.ok ? result.value : []) {
        expect(inMaxBounds(item)).toBe(true);
        expect(PLACE_PRECISIONS).toContain(item.precision);
      }
    }
  });

  it('gives an empty list for any other address', async () => {
    expect(await fakeLookup().find('Nowhere')).toEqual({
      ok: true,
      value: [],
    });
  });

  it('gives a copy, so a caller cannot change the next answer', async () => {
    const lookup = fakeLookup();
    const first = await lookup.find('Example Farm');

    if (first.ok) {
      first.value[0].name = 'Changed';
    }

    const second = await lookup.find('Example Farm');

    expect(second.ok && second.value[0].name).toBe('Example Farm');
  });
});
