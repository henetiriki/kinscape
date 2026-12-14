import { describe, expect, it } from 'vitest';

import { person } from '@ks/lib/domain/persons/__tests__/person';
import {
  byName,
  findPeople,
  matchesQuery,
  peopleChoices,
  personLabel,
  surnameLine,
  surnameMatch,
} from '@ks/lib/domain/persons/list.mts';

const hendrik = person({ givenNames: 'Hendrik Willem', surname: 'Botha' });
const maria = person({
  givenNames: 'Maria',
  maidenName: 'Pretorius',
  surname: 'du Toit',
  variants: ['v.d. Merwe'],
});

// PPL-01
describe('byName', () => {
  it('orders by surname, ignoring case', () => {
    const list = [
      person({ givenNames: 'Anna', surname: 'van Wyk' }),
      person({ givenNames: 'Zed', surname: 'botha' }),
      person({ givenNames: 'Y', surname: 'Cloete' }),
    ];

    expect(list.sort(byName).map(({ surname }) => surname)).toEqual([
      'botha',
      'Cloete',
      'van Wyk',
    ]);
  });

  it('ignores accents', () => {
    const list = [
      person({ givenNames: 'B', surname: 'Eloff' }),
      person({ givenNames: 'A', surname: 'Éloff' }),
      person({ givenNames: 'C', surname: 'Ebersohn' }),
    ];

    // "Éloff" and "Eloff" tie, so the given names put A before B.
    expect(list.sort(byName).map(({ givenNames }) => givenNames)).toEqual([
      'C',
      'A',
      'B',
    ]);
  });

  it('breaks a tie on the given names', () => {
    const list = [
      person({ givenNames: 'Maria', surname: 'Botha' }),
      person({ givenNames: 'Hendrik', surname: 'Botha' }),
    ];

    expect(list.sort(byName).map(({ givenNames }) => givenNames)).toEqual([
      'Hendrik',
      'Maria',
    ]);
  });
});

// PPL-01, PPL-02
describe('findPeople', () => {
  const pieter = person({
    givenNames: 'Pieter',
    id: 'a',
    surname: 'Fourie',
    variants: ['Fouri'],
  });
  const susanna = person({
    givenNames: 'Susanna',
    id: 'b',
    maidenName: 'Fourie',
    surname: 'Botha',
  });
  const mariaE = person({
    givenNames: 'Maria',
    id: 'c',
    surname: 'Foury',
    variants: ['Fourie'],
  });

  it('sorts by name, then keeps each match', () => {
    expect(findPeople([mariaE, pieter, susanna], 'fourie')).toEqual([
      { match: {}, person: susanna },
      { match: {}, person: pieter },
      { match: { variant: 'Fourie' }, person: mariaE },
    ]);
  });

  it('lists everyone on a blank filter', () => {
    expect(
      findPeople([pieter, susanna], ' ').map(row => row.person.id)
    ).toEqual(['b', 'a']);
  });

  it('gives no rows when nothing matches', () => {
    expect(findPeople([pieter], 'zzz')).toEqual([]);
  });

  it('leaves its input in order', () => {
    const list = [pieter, susanna];

    findPeople(list, '');

    expect(list).toEqual([pieter, susanna]);
  });
});

// PPL-01
describe('matchesQuery', () => {
  it('matches everyone on an empty or blank query', () => {
    expect(matchesQuery(hendrik, '')).toEqual({});
    expect(matchesQuery(hendrik, '   ')).toEqual({});
  });

  it.each([
    'hend',
    'BOTHA',
    'botha',
    'hendrik willem botha',
    'botha, hendrik',
    'willem  bot',
  ])('matches %s on the name', query => {
    expect(matchesQuery(hendrik, query)).toEqual({});
  });

  it('matches without regard to accents', () => {
    expect(matchesQuery(person({ givenNames: 'André' }), 'andre')).toEqual({});
    expect(matchesQuery(person({ givenNames: 'Andre' }), 'ANDRÉ')).toEqual({});
  });

  it('matches the maiden name', () => {
    expect(matchesQuery(maria, 'pretor')).toEqual({});
  });

  it('matches a variant and says which one', () => {
    expect(matchesQuery(maria, 'v.d.')).toEqual({ variant: 'v.d. Merwe' });
  });

  it('prefers the name when both the name and a variant match', () => {
    expect(matchesQuery(maria, 'toit')).toEqual({});
  });

  it('does not match another Person', () => {
    expect(matchesQuery(hendrik, 'maria')).toBeUndefined();
    expect(matchesQuery(maria, 'zzz')).toBeUndefined();
  });
});

// EXP-03, PPL-01
describe('surnameMatch', () => {
  const jan = person({ id: 'a', surname: 'Rossouw' });
  const anna = person({ id: 'b', maidenName: 'Rossouw', surname: 'Botha' });
  const pieter = person({
    id: 'c',
    surname: 'Rossau',
    variants: ['Rossouw', 'Rosso'],
  });
  const smit = person({ id: 'd', surname: 'Smit' });
  const all = [smit, jan, anna, pieter];

  it('keeps each Person whose surname equals the token', () => {
    expect([...surnameMatch([jan, smit], ['Rossouw']).ids]).toEqual(['a']);
  });

  it('matches the maiden name', () => {
    expect([...surnameMatch([anna, smit], ['Rossouw']).ids]).toEqual(['b']);
  });

  it('matches a variant, with no case and no accents', () => {
    expect([...surnameMatch([pieter], ['róssouw']).ids]).toEqual(['c']);
  });

  it('does not match part of a name', () => {
    expect(surnameMatch(all, ['Ross']).ids.size).toBe(0);
    expect(surnameMatch(all, ['Rossouws']).ids.size).toBe(0);
  });

  it('keeps the Persons of either token', () => {
    expect([...surnameMatch(all, ['Smit', 'Botha']).ids].sort()).toEqual([
      'b',
      'd',
    ]);
  });

  it('keeps no Person for no token, or for an empty maiden name', () => {
    expect(surnameMatch(all, []).ids.size).toBe(0);
    expect(surnameMatch([smit], ['']).ids.size).toBe(0);
  });

  it('lists the spellings of the kept Persons, the token first (D5)', () => {
    expect(surnameMatch([pieter, jan, smit], ['rossouw']).spellings).toEqual([
      'Rossouw',
      'Rossau',
      'Rosso',
    ]);
  });

  it('puts the spellings of a token in token order, then the rest by collation', () => {
    expect(surnameMatch(all, ['Smit', 'Rossouw']).spellings).toEqual([
      'Smit',
      'Rossouw',
      'Botha',
      'Rossau',
      'Rosso',
    ]);
  });

  it('shows each spelling once, ignoring case and accents', () => {
    const twin = person({ id: 'e', surname: 'ROSSOUW' });

    expect(surnameMatch([jan, twin], ['rossouw']).spellings).toEqual([
      'Rossouw',
    ]);
  });

  it('lists nothing for a token that keeps no Person', () => {
    expect(surnameMatch(all, ['Nobody']).spellings).toEqual([]);
  });
});

// EXP-03
describe('peopleChoices', () => {
  it('lists Anyone, then each Person in the order of the names (D1)', () => {
    const jan = person({ givenNames: 'Jan', id: 'a', surname: 'Rossouw' });
    const anna = person({ givenNames: 'Anna', id: 'b', surname: 'Botha' });

    expect(peopleChoices([jan, anna])).toEqual([
      { label: 'Anyone', value: '' },
      { label: 'Botha, Anna', value: 'b' },
      { label: 'Rossouw, Jan', value: 'a' },
    ]);
  });

  it('takes the label of the first choice', () => {
    const jan = person({ givenNames: 'Jan', id: 'a', surname: 'Rossouw' });

    expect(peopleChoices([jan], 'Choose a person')).toEqual([
      { label: 'Choose a person', value: '' },
      { label: 'Rossouw, Jan', value: 'a' },
    ]);
  });
});

// EXP-03
describe('surnameLine', () => {
  const pieter = person({ surname: 'Rossau', variants: ['Rossouw'] });

  it('lists the spellings of the kept Persons (D5)', () => {
    expect(surnameLine([pieter], ['rossouw'])).toBe(
      'Matches spelling variants too (Rossouw, Rossau)'
    );
  });

  it('lists nothing when the tokens keep no Person', () => {
    expect(surnameLine([pieter], [])).toBe('Matches spelling variants too');
  });
});

// PPL-01
describe('personLabel', () => {
  const named = { givenNames: 'Jan', surname: 'Rossouw' };

  it('shows both years', () => {
    expect(personLabel(person({ ...named, born: '1850', died: '1910' }))).toBe(
      'Rossouw, Jan (1850–1910)'
    );
  });

  it('keeps the qualifier of a date', () => {
    expect(
      personLabel(person({ ...named, born: 'c. 1850', died: '1910' }))
    ).toBe('Rossouw, Jan (c. 1850–1910)');
  });

  it('keeps the death date of a deceased Person', () => {
    expect(
      personLabel(
        person({ ...named, born: '1850', deceased: true, died: '1910' })
      )
    ).toBe('Rossouw, Jan (1850–1910)');
  });

  it('shows "?" for an unknown birth', () => {
    expect(personLabel(person({ ...named, died: '1932' }))).toBe(
      'Rossouw, Jan (?–1932)'
    );
  });

  it('ends in "?" for a deceased Person with no death date', () => {
    expect(
      personLabel(person({ ...named, born: '1850', deceased: true }))
    ).toBe('Rossouw, Jan (1850–?)');
    expect(personLabel(person({ ...named, deceased: true }))).toBe(
      'Rossouw, Jan (?–?)'
    );
  });

  it('ends at the dash with no death date and no deceased mark', () => {
    expect(personLabel(person({ ...named, born: '1889' }))).toBe(
      'Rossouw, Jan (1889–)'
    );
  });

  it('shows no brackets with no dates and no deceased mark', () => {
    expect(personLabel(person(named))).toBe('Rossouw, Jan');
  });

  it('shows only the surname when there are no given names', () => {
    expect(personLabel(person({ surname: 'Rossouw' }))).toBe('Rossouw');
  });
});
