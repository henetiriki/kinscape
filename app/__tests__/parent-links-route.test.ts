import { describe, expect, it } from 'vitest';

import { addPerson, setupRoute } from '@ks/app/__tests__/pin-trees';
import {
  noSessionCase,
  noStoreCase,
  readThrowsCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/parent-links/route';

// EXP-03, NFR-03, NFR-10. Data is synthetic.

const person = (n: number) =>
  `01900000-0000-7000-8000-0000000000b${n}` as never;

const relationship = (n: number) =>
  `01900000-0000-7000-9000-0000000000e${n}` as never;

describe('GET /data/parent-links', () => {
  // NFR-03
  noSessionCase(GET);

  // EXP-03
  it('sends only the biological and the adoptive link, with two fields (D1)', async () => {
    const { open, signInAs } = await setupRoute();
    const tree = await open('a');

    for (const n of [1, 2, 3, 4, 5]) {
      await addPerson(tree, person(n), 'Bo');
    }

    const link = (n: number, child: number, subtype: string) =>
      tree.relationships.create({
        childId: person(child),
        id: relationship(n),
        parentId: person(1),
        subtype,
        type: 'parent',
      } as never);

    await link(1, 2, 'biological');
    await link(2, 3, 'adoptive');
    await link(3, 4, 'step');
    await tree.relationships.create({
      id: relationship(4),
      personAId: person(1),
      personBId: person(5),
      type: 'spouse',
    } as never);
    signInAs('a');

    const response = await GET();
    const body = (await response.json()) as Record<string, unknown>[];

    expect(response.status).toBe(200);
    expect(body).toEqual([
      { childId: person(2), parentId: person(1) },
      { childId: person(3), parentId: person(1) },
    ]);
    expect(JSON.stringify(body)).not.toMatch(/subtype|step|spouse/);
  });

  // NFR-10
  it('sends each Account only the links of its own Tree', async () => {
    const { open, signInAs } = await setupRoute();
    const tree = await open('b');

    await addPerson(tree, person(2), 'Bo', 'Smit b');
    await tree.relationships.create({
      childId: person(2),
      id: relationship(1),
      parentId: '01900000-0000-7000-8000-0000000000a1',
      subtype: 'biological',
      type: 'parent',
    } as never);
    signInAs('a');

    expect(await (await GET()).json()).toEqual([]);

    signInAs('b');

    expect(await (await GET()).json()).toHaveLength(1);
  });

  // NFR-03
  noStoreCase(GET);

  // NFR-03
  readThrowsCase(GET, 'listRelationships');
});
