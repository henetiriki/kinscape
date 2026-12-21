import { describe, expect, it } from 'vitest';

import {
  addPerson,
  addResidence,
  NO_PLACE_PIN,
  overrideStore,
  PERSON,
  PIN,
  PLACE,
  setupPlacelessPin,
  setupRoute,
} from '@ks/app/__tests__/pin-trees';
import {
  bodyForA,
  missingRowCase,
  noSessionCase,
  noStoreCase,
  readThrowsCase,
  sameNotFoundCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/pins/[id]/edit/route';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// PIN-02, NFR-03, NFR-10. Data is synthetic.
const ask = (id: string) =>
  GET(new Request('https://x'), { params: Promise.resolve({ id }) });

describe('GET /data/pins/{id}/edit', () => {
  // NFR-03
  noSessionCase(() => ask(PIN));

  // PIN-02, NFR-10
  it('sends the fields of the form and no Pin id or Place id', async () => {
    const body = await bodyForA(() => ask(PIN));

    expect(body).toEqual({
      address: '1 Church Street',
      date: '1850',
      eventType: 'baptism',
      latitude: -33.9,
      longitude: 18.4,
      notes: 'A private note',
      personId: PERSON,
      precision: 'town',
      sources: 'A parish register',
      version: 1,
    });
    expect(JSON.stringify(body)).not.toContain(PIN);
    expect(JSON.stringify(body)).not.toContain('a000-0000000000c1');
  });

  // PIN-10
  it('sends the fields of a Pin with no Place, with no point or precision', async () => {
    await setupPlacelessPin('1851');

    const response = await ask(NO_PLACE_PIN);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      address: '',
      date: '1851',
      eventType: 'residence',
      inferred: { date1: '1850', eventType: 'baptism', qualifier: 'EXACT' },
      notes: '',
      personId: PERSON,
      sources: '',
      version: 1,
    });
  });

  // PIN-10
  it('sends the giving Pin and the Place name on the first day of a Pin with no Place', async () => {
    const made = await setupRoute();
    const tree = await made.open('a');
    const names = await tree.places.getNames(PLACE as never);

    await tree.places.saveNames(
      placeNamesInputSchema.parse({
        names: [{ name: 'Graaff-Reinet' }],
        placeId: PLACE,
      }),
      names!.version
    );
    await addResidence(tree, {
      date: '1860',
      id: NO_PLACE_PIN,
      personId: PERSON,
    });
    made.signInAs('a');

    const body = (await (await ask(NO_PLACE_PIN)).json()) as Record<
      string,
      unknown
    >;

    expect(body.inferred).toEqual({
      date1: '1850',
      eventType: 'baptism',
      placeName: 'Graaff-Reinet',
      qualifier: 'EXACT',
    });
    expect(JSON.stringify(body)).not.toContain(PIN);
    expect(JSON.stringify(body)).not.toContain(PLACE);
  });

  // PIN-10
  it('sends no Place name when the Place has no name on that day', async () => {
    await setupPlacelessPin('1860');

    const body = (await (await ask(NO_PLACE_PIN)).json()) as {
      inferred: Record<string, unknown>;
    };

    expect(body.inferred).toEqual({
      date1: '1850',
      eventType: 'baptism',
      qualifier: 'EXACT',
    });
  });

  // PIN-10
  it('sends no giving Pin when the names of its Place are missing', async () => {
    const made = await setupPlacelessPin('1860');

    overrideStore(made.store, { findPlaceNames: async () => undefined });

    const response = await ask(NO_PLACE_PIN);

    expect(response.status).toBe(200);
    expect(await response.json()).not.toHaveProperty('inferred');
  });

  // PIN-10
  it('sends no giving Pin for a Pin with its own Place', async () => {
    const { signInAs } = await setupRoute();

    signInAs('a');

    expect(await (await ask(PIN)).json()).not.toHaveProperty('inferred');
  });

  // PIN-10
  it('sends no giving Pin for an Unmapped pin', async () => {
    const made = await setupRoute();
    const tree = await made.open('a');
    const other = '01900000-0000-7000-8000-0000000000a2';

    await addPerson(tree, other, 'Jan');
    await addResidence(tree, {
      date: '1860',
      id: NO_PLACE_PIN,
      personId: other,
    });
    made.signInAs('a');

    expect(await (await ask(NO_PLACE_PIN)).json()).not.toHaveProperty(
      'inferred'
    );
  });

  // NFR-10
  sameNotFoundCase(ask);

  // NFR-03
  noStoreCase(() => ask(PIN));

  // PIN-02
  missingRowCase(() => ask(PIN), 'the Place of the Pin is', 'findPlace');

  // NFR-03
  readThrowsCase(() => ask(PIN), 'findPin');
});
