import { describe, expect, it } from 'vitest';

import type { PlaceId } from '@ks/lib/domain/ids/types.ts';

import { checkRows, rowsOf } from '@ks/lib/domain/places/name-rows.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-04. Data is synthetic.

const PLACE = '01900000-0000-7000-a000-0000000000c1' as PlaceId;
const row = (name: string, from = '', to = '') => ({ from, name, to });

describe('rowsOf', () => {
  it('gives the text of each saved name', () => {
    const { names } = placeNamesInputSchema.parse({
      names: [
        { from: '1820', name: 'Port Elizabeth', to: '2021' },
        { name: 'Gqeberha' },
      ],
      placeId: PLACE,
    });

    expect(rowsOf(names)).toEqual([
      row('Port Elizabeth', '1820', '2021'),
      row('Gqeberha'),
    ]);
  });
});

describe('checkRows', () => {
  it('gives the input of valid rows', () => {
    const result = checkRows(
      [row(' Port Elizabeth ', '1820', '2021'), row('Gqeberha', '2021')],
      PLACE
    );

    expect(result.ok && result.value.placeId).toBe(PLACE);
    expect(result.ok && result.value.names.map(name => name.name)).toEqual([
      'Port Elizabeth',
      'Gqeberha',
    ]);
  });

  // The action parses the request with the same schema, so a dated name must survive that parse.
  it('gives the trimmed text of each row, which the schema of the action parses with its dates', () => {
    const result = checkRows(
      [row(' Port Elizabeth ', ' 1820 ', '2021'), row('Gqeberha', '2021')],
      PLACE
    );

    expect(result).toEqual({
      ok: true,
      value: {
        names: [
          { from: '1820', name: 'Port Elizabeth', to: '2021' },
          { from: '2021', name: 'Gqeberha', to: '' },
        ],
        placeId: PLACE,
      },
    });

    const parsed = placeNamesInputSchema.safeParse(result.ok && result.value);

    expect(parsed.success && parsed.data.names[0].from?.date1).toBe('1820');
  });

  it('trims the To text too', () => {
    const result = checkRows([row('A', '1820', ' 2021 ')], PLACE);

    expect(result.ok && result.value.names[0].to).toBe('2021');
  });

  it('refuses a name with a NUL character, as the schema does, and does not throw', () => {
    expect(checkRows([row('A\0B')], PLACE)).toEqual({
      error: [{ name: 'Use a name with no hidden character.' }],
      ok: false,
    });
  });

  it('accepts no rows', () => {
    expect(checkRows([], PLACE)).toEqual({
      ok: true,
      value: { names: [], placeId: PLACE },
    });
  });

  it('asks for a name', () => {
    expect(checkRows([row('  ')], PLACE)).toEqual({
      error: [{ name: 'Enter a name.' }],
      ok: false,
    });
  });

  it('gives the date message on From and To', () => {
    const result = checkRows([row('A'), row('B', '1850s', 'x')], PLACE);

    expect(!result.ok && result.error[0]).toEqual({});
    expect(!result.ok && Object.keys(result.error[1]!)).toEqual(['from', 'to']);
    expect(!result.ok && result.error[1]!.from).toContain('Use a');
  });

  it('puts a To before the From on the To field', () => {
    expect(checkRows([row('A', '1850', '1820')], PLACE)).toEqual({
      error: [{ to: 'Enter a To date after the From date.' }],
      ok: false,
    });
  });

  it('accepts a name that starts and ends in one year', () => {
    expect(checkRows([row('A', '1850', '1850')], PLACE).ok).toBe(true);
  });

  it('refuses a name that is too long', () => {
    expect(checkRows([row('A'.repeat(201))], PLACE)).toEqual({
      error: [{ name: 'Use 200 characters or fewer.' }],
      ok: false,
    });
  });
});
