import type { PersonId } from '#ks/lib/domain/ids/types.ts';
import type {
  Refusal,
  RelationshipInput,
} from '#ks/lib/domain/relationships/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';

import { branchOf } from '#ks/lib/domain/relationships/branch.mts';
import { err, ok } from '#ks/lib/domain/result/result.mts';

type ParentRelationship = Extract<RelationshipInput, { type: 'parent' }>;

const MAX_BIOLOGICAL_PARENTS = 2;

const isParent = (value: RelationshipInput): value is ParentRelationship =>
  value.type === 'parent';

/** The Persons a Relationship joins: the parent then the child, or Person A then Person B. */
export const endsOf = (
  relationship: RelationshipInput
): readonly [PersonId, PersonId] =>
  relationship.type === 'parent'
    ? [relationship.parentId, relationship.childId]
    : [relationship.personAId, relationship.personBId];

const isDuplicate = (input: RelationshipInput, other: RelationshipInput) => {
  if (input.type === 'parent') {
    return (
      isParent(other) &&
      other.parentId === input.parentId &&
      other.childId === input.childId
    );
  }

  return (
    other.type === 'spouse' &&
    ((other.personAId === input.personAId &&
      other.personBId === input.personBId) ||
      (other.personAId === input.personBId &&
        other.personBId === input.personAId))
  );
};

const parentRefusal = (
  input: ParentRelationship,
  others: RelationshipInput[]
): Refusal | undefined => {
  const parents = others.filter(isParent);

  if (
    input.subtype === 'biological' &&
    parents.filter(
      other => other.childId === input.childId && other.subtype === 'biological'
    ).length >= MAX_BIOLOGICAL_PARENTS
  ) {
    return 'third-biological-parent';
  }

  // A parent who is already below the child closes a cycle.
  return branchOf(parents, input.childId, 'descendants').has(input.parentId)
    ? 'cycle'
    : undefined;
};

/**
 * Whether `input` may join `existing` (PPL-02). A Relationship in `existing`
 * with the id of `input` is the one an update replaces, so it does not count.
 * When two refusals apply, the first of `self`, `duplicate`,
 * `third-biological-parent` and `cycle` shows.
 */
export const checkRelationship = (
  input: RelationshipInput,
  existing: RelationshipInput[]
): Result<RelationshipInput, Refusal> => {
  const others = existing.filter(other => other.id !== input.id);

  const [first, second] = endsOf(input);

  if (first === second) {
    return err('self');
  }

  if (others.some(other => isDuplicate(input, other))) {
    return err('duplicate');
  }

  const refusal =
    input.type === 'parent' ? parentRefusal(input, others) : undefined;

  return refusal === undefined ? ok(input) : err(refusal);
};
