import type {
  ParentLink,
  Relationship,
} from '#ks/lib/domain/relationships/types.ts';

/** The direction of a branch: up to the parents, or down to the children. */
type Direction = 'ancestors' | 'descendants';

type PersonId = ParentLink['childId'];

/**
 * The biological and adoptive parent links of a Tree, with only the two ids (EXP-03). A step link
 * and a spouse link are not in the result, so no walk can reach a Person through them.
 */
export const parentLinksOf = (
  relationships: readonly Relationship[]
): ParentLink[] =>
  relationships.flatMap(relationship =>
    relationship.type === 'parent' && relationship.subtype !== 'step'
      ? [{ childId: relationship.childId, parentId: relationship.parentId }]
      : []
  );

/**
 * The Persons of a branch: `start`, then each Person that the links reach, up for `ancestors` and
 * down for `descendants`. One adjacency map and one visited set make the walk linear in the
 * links (NFR-01).
 */
export const branchOf = (
  links: readonly ParentLink[],
  start: PersonId,
  direction: Direction
): Set<PersonId> => {
  const next = new Map<PersonId, PersonId[]>();

  for (const { childId, parentId } of links) {
    const [from, to] =
      direction === 'descendants' ? [parentId, childId] : [childId, parentId];

    const reached = next.get(from);

    if (reached === undefined) {
      next.set(from, [to]);
    } else {
      reached.push(to);
    }
  }

  const branch = new Set<PersonId>([start]);
  const queue = [start];

  for (const person of queue) {
    for (const reached of next.get(person) ?? []) {
      if (!branch.has(reached)) {
        branch.add(reached);
        queue.push(reached);
      }
    }
  }

  return branch;
};
