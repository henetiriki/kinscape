import { describe, expect, it } from 'vitest';

import { parseFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  DIVORCE_BEFORE_MARRIAGE,
  MAX_RELATIONSHIPS,
  relationshipInputSchema,
} from '@ks/lib/domain/relationships/schemas.mts';

const ID = '00000000-0000-4000-8000-0000000000a1';
const A = '00000000-0000-4000-8000-0000000000b1';
const B = '00000000-0000-4000-8000-0000000000b2';

const parent = {
  childId: B,
  id: ID,
  parentId: A,
  subtype: 'biological',
  type: 'parent',
};
const spouse = { id: ID, personAId: A, personBId: B, type: 'spouse' };

const date = (text: string) => {
  const parsed = parseFuzzyDate(text);

  if (!parsed.ok) {
    throw new Error(text);
  }

  return parsed.value;
};

// PPL-02
describe('relationshipInputSchema', () => {
  it('parses a parent', () => {
    const result = relationshipInputSchema.parse(parent);

    expect(result).toEqual(parent);
  });

  it('parses the dates of a spouse to the same value as the input', () => {
    const result = relationshipInputSchema.parse({
      ...spouse,
      divorce: '1885',
      marriage: 'ABT 1870',
    });

    expect(result).toEqual({
      ...spouse,
      divorce: date('1885'),
      marriage: date('ABT 1870'),
    });
  });

  it('refuses a bad date', () => {
    expect(
      relationshipInputSchema.safeParse({ ...spouse, marriage: 'soon' }).success
    ).toBe(false);
  });

  it('refuses a parent with no subtype', () => {
    expect(
      relationshipInputSchema.safeParse({ ...parent, subtype: undefined })
        .success
    ).toBe(false);
  });

  it('refuses a spouse with a subtype', () => {
    expect(
      relationshipInputSchema.safeParse({ ...spouse, subtype: 'biological' })
        .success
    ).toBe(false);
  });

  it('refuses an id that is not a UUID', () => {
    expect(
      relationshipInputSchema.safeParse({ ...parent, parentId: 'x' }).success
    ).toBe(false);
  });

  it('refuses a divorce before the marriage', () => {
    const result = relationshipInputSchema.safeParse({
      ...spouse,
      divorce: '1870',
      marriage: '1885',
    });

    expect(result.success).toBe(false);
  });

  it('accepts a divorce on the day of the marriage', () => {
    expect(
      relationshipInputSchema.safeParse({
        ...spouse,
        divorce: '14 MAR 1870',
        marriage: '14 MAR 1870',
      }).success
    ).toBe(true);
  });

  it('refuses a divorce one day before the marriage, with the issue on the divorce', () => {
    const result = relationshipInputSchema.safeParse({
      ...spouse,
      divorce: '13 MAR 1870',
      marriage: '14 MAR 1870',
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        message: DIVORCE_BEFORE_MARRIAGE,
        path: ['divorce'],
      }),
    ]);
    expect(DIVORCE_BEFORE_MARRIAGE).toBe('divorce is before marriage');
  });

  it('accepts a spouse with one date or none', () => {
    expect(
      relationshipInputSchema.safeParse({ ...spouse, divorce: '1870' }).success
    ).toBe(true);
    expect(
      relationshipInputSchema.safeParse({ ...spouse, marriage: '1870' }).success
    ).toBe(true);
    expect(relationshipInputSchema.safeParse(spouse).success).toBe(true);
  });

  it('limits a list to 10,000 Relationships', () => {
    expect(MAX_RELATIONSHIPS).toBe(10_000);
  });

  it('gives the issue "not a UUID" for a bad id', () => {
    const result = relationshipInputSchema.safeParse({
      ...parent,
      parentId: 'x',
    });

    expect(result.error?.issues).toEqual([
      expect.objectContaining({ message: 'not a UUID', path: ['parentId'] }),
    ]);
  });

  it('accepts a marriage "ABT 1870" and a divorce in 1870', () => {
    expect(
      relationshipInputSchema.safeParse({
        ...spouse,
        divorce: '1870',
        marriage: 'ABT 1870',
      }).success
    ).toBe(true);
  });
});
