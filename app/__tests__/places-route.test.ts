import { describe, expect, it } from 'vitest';

import { PLACE, setupRoute } from '@ks/app/__tests__/pin-trees';
import {
  noSessionCase,
  noStoreCase,
  readThrowsCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/places/route';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// EXP-04, NFR-03, NFR-10. Data is synthetic.

const OTHER_PLACE = '01900000-0000-7000-a000-0000000000c2';

const setup = async () => {
  const made = await setupRoute();

  return {
    ...made,
    nameThe: async (subject: 'a' | 'b', placeId: string) =>
      (await made.open(subject)).places.saveNames(
        placeNamesInputSchema.parse({
          names: [
            { from: '2021', name: 'Gqeberha' },
            { name: `Port Elizabeth ${subject}`, to: '2021' },
          ],
          placeId,
        }),
        1
      ),
  };
};

describe('GET /data/places', () => {
  // NFR-03
  noSessionCase(GET);

  // EXP-04
  it('sends each named Place with its point, version and names, and leaves out a Place with no name', async () => {
    const { nameThe, open, signInAs } = await setup();
    const tree = await open('a');

    await tree.places.create({
      id: OTHER_PLACE,
      latitude: -26.2,
      longitude: 28,
      precision: 'town',
    } as never);
    await nameThe('a', PLACE);
    signInAs('a');

    const response = await GET();
    const body = (await response.json()) as {
      id: string;
      latitude: number;
      longitude: number;
      names: { from?: { date1: string }; name: string }[];
      precision: string;
      version: number;
    }[];

    expect(response.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      id: PLACE,
      latitude: -33.9,
      longitude: 18.4,
      precision: 'town',
      version: 2,
    });
    expect(body[0].names.map(name => name.name)).toEqual([
      'Port Elizabeth a',
      'Gqeberha',
    ]);
    expect(body[0].names[1].from?.date1).toBe('2021');
  });

  // EXP-04
  it('leaves a Place out after a save with no names', async () => {
    const { open, signInAs } = await setup();
    const tree = await open('a');

    await tree.places.saveNames(
      placeNamesInputSchema.parse({
        names: [{ name: 'Gqeberha' }],
        placeId: PLACE,
      }),
      1
    );
    await tree.places.saveNames(
      placeNamesInputSchema.parse({ names: [], placeId: PLACE }),
      2
    );
    signInAs('a');

    expect(await (await GET()).json()).toEqual([]);
  });

  // NFR-10
  it('sends each Account only the names of its own Tree', async () => {
    const { nameThe, signInAs } = await setup();

    await nameThe('a', PLACE);
    signInAs('b');

    expect(await (await GET()).json()).toEqual([]);

    await nameThe('b', PLACE);

    const forB = (await (await GET()).json()) as {
      names: { name: string }[];
    }[];

    expect(forB.flatMap(place => place.names.map(name => name.name))).toEqual([
      'Port Elizabeth b',
      'Gqeberha',
    ]);
  });

  // NFR-03
  noStoreCase(GET);

  // NFR-03
  readThrowsCase(GET, 'listPlaceNames', {
    leak: /Gqeberha/,
    message: 'Gqeberha',
  });
});
