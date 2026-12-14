import { describe, expect, it } from 'vitest';

import { FIXTURES, MARIA } from '@ks/server/auth/fixtures.mts';
import { SYNTHETIC } from '@ks/server/auth/synthetic.mts';

describe('SYNTHETIC', () => {
  it('holds the Account and the Tree of the test-only memory sign-in', () => {
    expect(SYNTHETIC).toEqual({
      accountId: '00000000-0000-4000-8000-0000000000a1',
      email: 'synthetic@example.test',
      issuer: 'synthetic',
      password: 'synthetic-password',
      subject: 'synthetic-subject',
      treeId: '00000000-0000-4000-8000-0000000000b1',
      treeName: 'Synthetic Tree',
    });
  });
});

describe('FIXTURES', () => {
  const family = FIXTURES.find(fixture => fixture.email.includes('family'))!;
  const personId = (n: number) => `01900000-0000-7000-8000-000000000${100 + n}`;

  it('has the emails and Trees of the Specs', () => {
    expect(FIXTURES.map(fixture => [fixture.email, fixture.treeName])).toEqual([
      ['researcher@example.com', 'Researcher Tree'],
      ['r.family@example.com', 'Family Tree'],
      ['r.alone@example.com', 'Alone Tree'],
      ['r.failing@example.com', 'Failing Tree'],
    ]);
  });

  it('marks only the Failing Tree as failing, and holds Maria alone in it', () => {
    const failing = FIXTURES.filter(fixture => fixture.failing);

    expect(failing.map(fixture => fixture.treeName)).toEqual(['Failing Tree']);
    expect(failing[0].persons).toEqual([MARIA]);
    expect(failing[0].relationships).toEqual([]);
  });

  it('starts each email with "r", for the avatar letter', () => {
    for (const fixture of FIXTURES) {
      expect(fixture.email.startsWith('r')).toBe(true);
    }
  });

  it('holds 13 People and 8 Relationships in the Family Tree', () => {
    expect(family.persons).toHaveLength(13);
    expect(family.relationships).toHaveLength(8);
    expect(family.persons).toContain(MARIA);
  });

  it('holds Maria alone in the Alone Tree', () => {
    const alone = FIXTURES.find(fixture => fixture.email.includes('alone'))!;

    expect(alone.persons).toEqual([MARIA]);
    expect(alone.relationships).toEqual([]);
  });

  it('holds no Person or Relationship in the researcher Tree', () => {
    expect(FIXTURES[0].persons).toEqual([]);
    expect(FIXTURES[0].relationships).toEqual([]);
  });

  it('gives Maria the fields of the board Person-edit', () => {
    expect(MARIA).toMatchObject({
      deceased: true,
      givenNames: 'Maria Magdalena',
      id: '01900000-0000-7000-8000-0000000000a1',
      maidenName: 'Rossouw',
      sex: 'F',
      surname: 'du Toit',
      variants: ['Du Toit', 'Dutoit', 'Du Tois'],
    });
  });

  // Data rules: each fixture Person is deceased.
  it('makes each Person deceased', () => {
    for (const fixture of FIXTURES) {
      for (const person of fixture.persons) {
        expect(person.deceased).toBe(true);
      }
    }
  });

  it('gives each Account its ids, issuer, subject and password', () => {
    expect(FIXTURES).toMatchObject([
      {
        accountId: '00000000-0000-4000-8000-0000000000a2',
        issuer: 'fixture',
        password: 'researcher-password',
        subject: 'researcher',
        treeId: '00000000-0000-4000-8000-0000000000b2',
      },
      {
        accountId: '00000000-0000-4000-8000-0000000000a3',
        issuer: 'fixture',
        password: 'family-password',
        subject: 'r.family',
        treeId: '00000000-0000-4000-8000-0000000000b3',
      },
      {
        accountId: '00000000-0000-4000-8000-0000000000a4',
        issuer: 'fixture',
        password: 'alone-password',
        subject: 'r.alone',
        treeId: '00000000-0000-4000-8000-0000000000b4',
      },
      {
        accountId: '00000000-0000-4000-8000-0000000000a5',
        issuer: 'fixture',
        password: 'failing-password',
        subject: 'r.failing',
        treeId: '00000000-0000-4000-8000-0000000000b5',
      },
    ]);
  });

  it('gives Maria the note and the date fields of the board Person-edit', () => {
    expect(MARIA).toMatchObject({
      birth: { date1: '1856', qualifier: 'ABT' },
      death: { date1: '1930-03-14', qualifier: 'EXACT' },
      notes: 'Her baptism record spells the family name Rossau.',
    });
  });

  it('holds the 12 other People of the Family Tree, in order', () => {
    const day = (date1: string, qualifier = 'EXACT') => ({ date1, qualifier });

    expect(family.persons.slice(1)).toMatchObject([
      {
        birth: day('1822'),
        death: day('1889'),
        givenNames: 'Jacobus',
        id: personId(1),
        surname: 'Rossouw',
      },
      {
        birth: day('1828', 'ABT'),
        death: day('1901'),
        givenNames: 'Johanna Petronella',
        id: personId(2),
        surname: 'Nel',
      },
      {
        birth: day('1819'),
        death: day('1890'),
        givenNames: 'Cornelis',
        id: personId(3),
        surname: 'Visser',
      },
      {
        birth: day('1878'),
        death: day('1951'),
        givenNames: 'Hendrik Willem',
        id: personId(4),
        surname: 'du Toit',
      },
      {
        birth: day('1881'),
        death: day('1948'),
        givenNames: 'Susanna',
        id: personId(5),
        surname: 'du Toit',
      },
      {
        birth: day('1845'),
        death: day('1910'),
        givenNames: 'Gerrit',
        id: personId(6),
        surname: 'van Wyk',
        variants: ['Van Wijk', 'Vanwyk'],
      },
      {
        birth: day('1840', 'BEF'),
        givenNames: 'Pieter',
        id: personId(7),
        surname: 'Fourie',
        variants: ['Fouri'],
      },
      {
        birth: day('1832'),
        death: day('1899'),
        givenNames: 'Hendrik Willem',
        id: personId(8),
        surname: 'Botha',
        variants: ['Bota'],
      },
      {
        birth: day('1835', 'ABT'),
        death: day('1901'),
        givenNames: 'Susanna',
        id: personId(9),
        maidenName: 'Fourie',
        surname: 'Botha',
      },
      {
        birth: day('1858'),
        death: day('1933'),
        givenNames: 'Maria Elizabeth',
        id: personId(10),
        surname: 'Foury',
        variants: ['Fourie'],
      },
      {
        birth: day('1871'),
        death: day('1948'),
        givenNames: 'Anna Catharina',
        id: personId(11),
        surname: 'le Roux',
        variants: ['Leroux', 'Le Rous'],
      },
      {
        birth: day('1868'),
        death: day('1920', 'AFT'),
        givenNames: 'Cornelis Johannes',
        id: personId(12),
        surname: 'Nel',
        variants: ['Nell'],
      },
    ]);
  });

  it('holds the 8 Relationships of Maria in the Family Tree, in order', () => {
    const maria = MARIA.id;
    const relationshipId = (n: number) =>
      `01900000-0000-7000-8000-000000000${200 + n}`;
    const march = { date1: '1875-03', qualifier: 'EXACT' };

    expect(family.relationships).toMatchObject([
      {
        childId: maria,
        id: relationshipId(1),
        parentId: personId(1),
        subtype: 'biological',
        type: 'parent',
      },
      {
        childId: maria,
        id: relationshipId(2),
        parentId: personId(2),
        subtype: 'adoptive',
        type: 'parent',
      },
      {
        childId: maria,
        id: relationshipId(3),
        parentId: personId(3),
        subtype: 'step',
        type: 'parent',
      },
      {
        childId: personId(4),
        id: relationshipId(11),
        parentId: maria,
        subtype: 'biological',
        type: 'parent',
      },
      {
        childId: personId(5),
        id: relationshipId(12),
        parentId: maria,
        subtype: 'adoptive',
        type: 'parent',
      },
      {
        divorce: { date1: '1890', qualifier: 'EXACT' },
        id: relationshipId(21),
        marriage: march,
        personAId: maria,
        personBId: personId(6),
        type: 'spouse',
      },
      {
        id: relationshipId(22),
        marriage: march,
        personAId: maria,
        personBId: personId(7),
        type: 'spouse',
      },
      {
        id: relationshipId(23),
        personAId: maria,
        personBId: personId(8),
        type: 'spouse',
      },
    ]);
    expect(family.relationships[6]).not.toHaveProperty('divorce');
    expect(family.relationships[7]).not.toHaveProperty('marriage');
  });

  it('puts both ends of each Relationship in its Tree', () => {
    for (const fixture of FIXTURES) {
      const ids = new Set(fixture.persons.map(person => person.id));

      for (const relationship of fixture.relationships) {
        const ends =
          relationship.type === 'parent'
            ? [relationship.parentId, relationship.childId]
            : [relationship.personAId, relationship.personBId];

        for (const end of ends) {
          expect(ids.has(end)).toBe(true);
        }
      }
    }
  });
});
