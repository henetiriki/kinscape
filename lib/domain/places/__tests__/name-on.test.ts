import { describe, expect, it } from 'vitest';

import type { PlaceName } from '@ks/lib/domain/places/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { nameOn } from '@ks/lib/domain/places/name-on.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-04. Data is synthetic.

const PLACE = '01900000-0000-7000-a000-0000000000c1';
const namesOf = (
  ...names: { from?: string; name: string; to?: string }[]
): PlaceName[] => placeNamesInputSchema.parse({ names, placeId: PLACE }).names;
const on = (year: string) => asDay(toDay(`${year}-01-01`));

describe('nameOn', () => {
  it('gives the nearer name when no name is valid', () => {
    const names = namesOf(
      { name: 'Old', to: '1900' },
      { from: '1950', name: 'New' }
    );

    expect(nameOn(names, on('1920'))).toEqual({ name: 'Old', valid: false });
    expect(nameOn(names, on('1940'))).toEqual({ name: 'New', valid: false });
  });

  it('gives the nearer name even when it starts after the day and the other one ended', () => {
    const names = namesOf(
      { from: '1950', name: 'Soon' },
      { name: 'Gone', to: '1900' }
    );

    expect(nameOn(names, on('1949'))).toEqual({ name: 'Soon', valid: false });
  });

  it('gives the name from 1950 over a name with no dates (D6)', () => {
    const names = namesOf({ name: 'Plain' }, { from: '1950', name: 'Dated' });

    expect(nameOn(names, on('2000'))).toEqual({ name: 'Dated', valid: true });
    expect(nameOn(names, on('1900'))).toEqual({ name: 'Plain', valid: true });
  });

  it('starts a "BEF 1900" From on 1 Jan 1900 (D10)', () => {
    const names = namesOf({ from: 'BEF 1900', name: 'Late' });

    expect(nameOn(names, on('1899')).valid).toBe(false);
    expect(nameOn(names, on('1900')).valid).toBe(true);
  });

  it('ends a To on the last day of its stated date (D10)', () => {
    const names = namesOf({ name: 'Old', to: '1900' });

    expect(nameOn(names, asDay(toDay('1900-12-31'))).valid).toBe(true);
    expect(nameOn(names, on('1901')).valid).toBe(false);
  });

  it('gives the earlier name of two nearest names at one distance (D10)', () => {
    const names = namesOf(
      { from: '1 JAN 1960', name: 'After' },
      { name: 'Before', to: '31 DEC 1939' }
    );
    const day = asDay((toDay('1939-12-31') + toDay('1960-01-01')) / 2);

    expect(Number.isInteger(day)).toBe(true);
    expect(nameOn(names, day).name).toBe('Before');
  });

  it('gives the name with the smaller gap, whatever the saved order', () => {
    const near = { name: 'Near', to: '1900' };
    const far = { name: 'Far', to: '1800' };

    expect(nameOn(namesOf(far, near), on('1950')).name).toBe('Near');
    expect(nameOn(namesOf(near, far), on('1950')).name).toBe('Near');

    const soon = { from: '1960', name: 'Soon' };
    const late = { from: '1990', name: 'Late' };

    expect(nameOn(namesOf(late, soon), on('1950')).name).toBe('Soon');
    expect(nameOn(namesOf(soon, late), on('1950')).name).toBe('Soon');
  });

  it('gives the earlier name when each name is one day from the day', () => {
    const after = { from: '1 JAN 1960', name: 'After' };
    const before = { name: 'Before', to: '30 DEC 1959' };
    const day = asDay(toDay('1959-12-31'));

    expect(nameOn(namesOf(after, before), day)).toEqual({
      name: 'Before',
      valid: false,
    });
    expect(nameOn(namesOf(before, after), day).name).toBe('Before');
  });

  it('gives the first saved name of two nearest names on one side', () => {
    const names = namesOf(
      { name: 'First', to: '1900' },
      { name: 'Second', to: '1900' }
    );

    expect(nameOn(names, on('1950')).name).toBe('First');
  });

  it('gives the first saved name of two names with no dates (D17)', () => {
    const names = namesOf({ name: 'Blouberg' }, { name: 'Rietfontein' });

    expect(nameOn(names, on('1950'))).toEqual({
      name: 'Blouberg',
      valid: true,
    });
  });

  it('gives the first saved name of two names from 1900 (D17)', () => {
    const names = namesOf(
      { from: '1900', name: 'A' },
      { from: '1900', name: 'B' }
    );

    expect(nameOn(names, on('1950')).name).toBe('A');
  });
});
