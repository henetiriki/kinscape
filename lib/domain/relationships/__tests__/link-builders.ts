import type { Relationship } from '@ks/lib/domain/relationships/types';

import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';

/** The synthetic id of Person `n`. */
export const id = (n: number) =>
  parsePersonId(`01900000-0000-7000-8000-${String(n).padStart(12, '0')}`)!;

const rid = (n: number) =>
  `01900000-0000-7000-9000-${String(n).padStart(12, '0')}` as Relationship['id'];

/** A parent link: Person `parentId` is a parent of Person `childId`. */
export const parent = (
  n: number,
  parentId: number,
  childId: number,
  subtype: 'adoptive' | 'biological' | 'step' = 'biological'
): Relationship => ({
  childId: id(childId),
  id: rid(n),
  parentId: id(parentId),
  subtype,
  type: 'parent',
  version: 1,
});

/** A spouse link between Person `a` and Person `b`. */
export const spouse = (n: number, a: number, b: number): Relationship => ({
  divorce: undefined,
  id: rid(n),
  marriage: undefined,
  personAId: id(a),
  personBId: id(b),
  type: 'spouse',
  version: 1,
});
