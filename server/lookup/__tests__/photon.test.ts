import { afterEach, describe, expect, it, vi } from 'vitest';

import { photonLookup } from '@ks/server/lookup/photon.mts';

type Feature = {
  geometry?: unknown;
  properties?: Record<string, unknown>;
};

const point = (longitude: number, latitude: number) => ({
  coordinates: [longitude, latitude],
  type: 'Point',
});

const feature = (index: number): Feature => ({
  geometry: point(24.5 + index / 100, -32.2),
  properties: {
    city: 'Graaff-Reinet',
    name: `Place ${index}`,
    osm_key: 'place',
    osm_value: 'town',
    state: 'Eastern Cape',
  },
});

const answer = (features: unknown, status = 200) =>
  new Response(JSON.stringify(features), { status });

const lookupWith = (response: Error | Response) => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    if (response instanceof Error) {
      throw response;
    }

    return response;
  });

  return { fetch, lookup: photonLookup({ fetch }) };
};

const oneFeature = async (properties: Record<string, unknown>) => {
  const { lookup } = lookupWith(
    answer({
      features: [{ geometry: point(24.5, -32.2), properties }],
    })
  );

  return lookup.find('x');
};

describe('photonLookup', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  // PIN-01
  it('gives 5 suggestions for 7 results, each with its fields', async () => {
    const { lookup } = lookupWith(
      answer({ features: Array.from({ length: 7 }, (_, i) => feature(i)) })
    );
    const result = await lookup.find('Graaff-Reinet');

    expect(result.ok && result.value).toHaveLength(5);
    expect(result.ok && result.value[0]).toEqual({
      latitude: -32.2,
      longitude: 24.5,
      name: 'Place 0',
      precision: 'town',
      province: 'Eastern Cape',
      town: 'Graaff-Reinet',
    });
  });

  it('sends the address, the box and a client name, and no language', async () => {
    const { fetch, lookup } = lookupWith(answer({ features: [] }));

    await lookup.find('Church Street & 1');

    const [url, init] = fetch.mock.calls[0];
    const parsed = new URL(String(url));

    expect(parsed.origin + parsed.pathname).toBe(
      'https://photon.komoot.io/api/'
    );
    expect([...parsed.searchParams.keys()].toSorted()).toEqual([
      'bbox',
      'limit',
      'q',
    ]);
    expect(parsed.searchParams.get('q')).toBe('Church Street & 1');
    expect(parsed.searchParams.get('limit')).toBe('5');
    expect(parsed.searchParams.get('bbox')).toBe('8,-42,42,-14');

    const headers = new Headers(init?.headers);

    expect([...headers.keys()]).toEqual(['user-agent']);
    expect(headers.get('user-agent')).toMatch(/^KinScape/);
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('gives an empty list for zero results', async () => {
    const { lookup } = lookupWith(answer({ features: [] }));

    expect(await lookup.find('nowhere')).toEqual({ ok: true, value: [] });
  });

  it('names a result with no name by its house number and street', async () => {
    const result = await oneFeature({
      housenumber: '12',
      osm_key: 'building',
      osm_value: 'yes',
      street: 'Church Street',
    });

    expect(result).toEqual({
      ok: true,
      value: [
        {
          latitude: -32.2,
          longitude: 24.5,
          name: '12 Church Street',
          precision: 'building',
        },
      ],
    });
  });

  it('names a result with no name by its street alone', async () => {
    const result = await oneFeature({ street: 'Church Street' });

    expect(result.ok && result.value[0]).toMatchObject({
      name: 'Church Street',
      precision: 'approximate',
    });
  });

  it('drops a result with no name and no street', async () => {
    expect(await oneFeature({ housenumber: '12' })).toEqual({
      ok: true,
      value: [],
    });
  });

  it('drops only the bad results', async () => {
    const outside = { ...feature(1), geometry: point(30, -10) };
    const west = { ...feature(2), geometry: point(7.9, -30) };
    const noPoint = { ...feature(3), geometry: { type: 'LineString' } };
    const short = {
      ...feature(4),
      geometry: { coordinates: [24], type: 'Point' },
    };
    const text = { ...feature(5), geometry: point('24' as never, -30) };
    const bare = { geometry: point(24, -30) };
    const { lookup } = lookupWith(
      answer({
        features: [
          outside,
          west,
          noPoint,
          short,
          text,
          bare,
          null,
          'x',
          feature(6),
        ],
      })
    );
    const result = await lookup.find('x');

    expect(result.ok && result.value.map(item => item.name)).toEqual([
      'Place 6',
    ]);
  });

  it('keeps the first 5 valid results', async () => {
    const { lookup } = lookupWith(
      answer({
        features: [
          { ...feature(0), geometry: point(99, 99) },
          ...Array.from({ length: 6 }, (_, i) => feature(i + 1)),
        ],
      })
    );
    const result = await lookup.find('x');

    expect(result.ok && result.value.map(item => item.name)).toEqual([
      'Place 1',
      'Place 2',
      'Place 3',
      'Place 4',
      'Place 5',
    ]);
  });

  it.each([
    ['an HTTP error', answer({ features: [] }, 503)],
    ['a body with no feature list', answer({ type: 'x' })],
    ['a body that is not JSON', new Response('<html>')],
    ['a feature list that is not a list', answer({ features: 'x' })],
    ['a thrown fetch', new Error('connect failed')],
  ])('gives unavailable for %s, and logs nothing', async (_, response) => {
    const spies = (['error', 'info', 'log', 'warn'] as const).map(method =>
      vi.spyOn(console, method).mockImplementation(() => undefined)
    );
    const { lookup } = lookupWith(response);
    const result = await lookup.find('secret address');

    expect(result).toEqual({ error: 'unavailable', ok: false });
    expect(JSON.stringify(result)).not.toContain('secret');

    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it('gives unavailable when the answer does not come in time', async () => {
    // `AbortSignal.timeout` ignores fake timers, so the test makes the signal and aborts it.
    const controller = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(controller.signal);
    const fetch = vi.fn<typeof globalThis.fetch>(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason);
          });
        })
    );
    const pending = photonLookup({ fetch }).find('x');

    controller.abort(new DOMException('timed out', 'TimeoutError'));

    expect(timeout).toHaveBeenCalledWith(5000);
    expect(await pending).toEqual({ error: 'unavailable', ok: false });
  });

  it('uses the global fetch when none is injected', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(answer({ features: [] }));

    expect(await photonLookup().find('x')).toEqual({ ok: true, value: [] });
    expect(spy).toHaveBeenCalledOnce();
  });
});
