import { describe, expect, it } from 'vitest';

import {
  id,
  parent,
  spouse,
} from '@ks/lib/domain/relationships/__tests__/link-builders';
import {
  branchOf,
  parentLinksOf,
} from '@ks/lib/domain/relationships/branch.mts';

describe('parentLinksOf', () => {
  // EXP-03
  it('keeps only the biological and adoptive parent links, with two fields', () => {
    expect(
      parentLinksOf([
        parent(1, 1, 2),
        parent(2, 1, 3, 'adoptive'),
        parent(3, 1, 4, 'step'),
        spouse(4, 1, 5),
      ])
    ).toEqual([
      { childId: id(2), parentId: id(1) },
      { childId: id(3), parentId: id(1) },
    ]);
  });
});

describe('branchOf', () => {
  // 1 → 2 → 4; 1 → 3 (adoptive); 1 → 5 (step); 6 is the spouse of 2; 7 is a stranger.
  const links = parentLinksOf([
    parent(1, 1, 2),
    parent(2, 1, 3, 'adoptive'),
    parent(3, 1, 5, 'step'),
    parent(4, 2, 4),
    spouse(5, 2, 6),
  ]);

  // EXP-03
  it('holds X and each descendant, an adoptive child too', () => {
    expect(branchOf(links, id(1), 'descendants')).toEqual(
      new Set([id(1), id(2), id(3), id(4)])
    );
  });

  // EXP-03
  it('leaves out a step child and a spouse', () => {
    const branch = branchOf(links, id(1), 'descendants');

    expect(branch.has(id(5))).toBe(false);
    expect(branch.has(id(6))).toBe(false);
  });

  // EXP-03
  it('holds X and each ancestor', () => {
    expect(branchOf(links, id(4), 'ancestors')).toEqual(
      new Set([id(1), id(2), id(4)])
    );
  });

  // EXP-03
  it('holds only X when X has no links', () => {
    expect(branchOf(links, id(7), 'descendants')).toEqual(new Set([id(7)]));
  });

  // EXP-03
  it('stops on links that form a cycle', () => {
    const cycle = [
      { childId: id(2), parentId: id(1) },
      { childId: id(3), parentId: id(2) },
      { childId: id(1), parentId: id(3) },
    ];

    expect(branchOf(cycle, id(1), 'descendants')).toEqual(
      new Set([id(1), id(2), id(3)])
    );
    expect(branchOf(cycle, id(1), 'ancestors')).toEqual(
      new Set([id(1), id(2), id(3)])
    );
  });

  // NFR-01
  it('walks a long line and a shared line once', () => {
    const line = Array.from({ length: 2000 }, (_, n) => ({
      childId: id(n + 2),
      parentId: id(n + 1),
    }));
    // A second path to the same Person must not repeat the visit.
    const diamond = [...line, { childId: id(3), parentId: id(1) }];

    expect(branchOf(diamond, id(1), 'descendants').size).toBe(2001);
  });
});
