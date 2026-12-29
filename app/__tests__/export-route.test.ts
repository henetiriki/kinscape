import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { adapters, jar } from '@ks/__tests__/cookie-mocks';
import { addTreeAccounts } from '@ks/__tests__/tree-accounts';
import {
  addPerson,
  nameThePlace,
  NO_PLACE_PIN,
  PERSON,
  PIN,
  PLACE,
  setupPlacelessPin,
  setupRoute,
} from '@ks/app/__tests__/pin-trees';
import {
  noSessionCase,
  noStoreCase,
  noTreeCase,
  readThrowsCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/export/route';

// NFR-04, NFR-03, NFR-10. Data is synthetic.

type Files = {
  geojson: { features: { geometry: unknown; properties: { pinId: string } }[] };
  tree: Record<string, { id?: string; placeId?: string }[]>;
};

/** The two files of the zip that the route sends. */
const filesOf = async (response: Response): Promise<Files> => {
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));

  return {
    geojson: JSON.parse(strFromU8(files['pins.geojson'])),
    tree: JSON.parse(strFromU8(files['tree.json'])),
  };
};

const idsOf = (rows: Files['tree'][string]) => rows.map(({ id }) => id);

describe('GET /data/export', () => {
  // NFR-03
  noSessionCase(GET);

  // NFR-03
  noTreeCase(GET);

  // NFR-04
  it('sends one zip with each record of the Tree of the Account', async () => {
    const { signInAs } = await setupRoute();

    signInAs('a');

    const response = await GET();
    const { geojson, tree } = await filesOf(response);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/zip');
    expect(response.headers.get('Content-Disposition')).toMatch(
      /^attachment; filename="kinscape-\d{4}-\d{2}-\d{2}\.zip"$/
    );
    expect(idsOf(tree.persons)).toEqual([PERSON]);
    expect(idsOf(tree.places)).toEqual([PLACE]);
    expect(idsOf(tree.pins)).toEqual([PIN]);
    expect(geojson.features.map(f => f.properties.pinId)).toEqual([PIN]);
  });

  // NFR-04
  it('sends each Relationship and Place name, and a Pin with no Place with no point', async () => {
    const { tree: repository } = await setupPlacelessPin('1860');
    const child = '01900000-0000-7000-8000-0000000000a2';
    const link = '01900000-0000-7000-d000-0000000000f1';

    await addPerson(repository, child, 'Ben');
    await repository.relationships.create({
      childId: child,
      id: link,
      parentId: PERSON,
      subtype: 'biological',
      type: 'parent',
    } as never);
    await nameThePlace(repository, 'Example Farm');

    const { geojson, tree } = await filesOf(await GET());

    expect(idsOf(tree.relationships)).toEqual([link]);
    expect(JSON.stringify(tree.placeNames)).toContain('Example Farm');
    expect(
      geojson.features.find(f => f.properties.pinId === NO_PLACE_PIN)!.geometry
    ).toBeNull();
  });

  // NFR-04
  it('sends a zip with no Feature for a Tree with no Pins', async () => {
    await setupRoute();

    const empty = await addTreeAccounts(['e']);

    adapters.current = { sessions: empty.sessions, store: empty.store };
    jar.get.mockReturnValue({ value: empty.tokens.e });

    const { geojson, tree } = await filesOf(await GET());

    expect(geojson.features).toEqual([]);
    expect(tree.pins).toEqual([]);
  });

  // NFR-10
  it('sends no record of another Tree', async () => {
    const { signInAs } = await setupRoute();

    signInAs('b');

    const { tree } = await filesOf(await GET());

    expect(idsOf(tree.persons)).toEqual([PERSON]);
    expect(JSON.stringify(tree)).not.toContain('Smit a');
    expect(JSON.stringify(tree)).toContain('Smit b');
  });

  // NFR-03
  noStoreCase(GET);

  // NFR-03
  readThrowsCase(GET, 'findTrees');
});
