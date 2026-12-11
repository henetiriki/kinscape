import { beforeEach, describe, expect, it, vi } from 'vitest';

const jar = vi.hoisted(() => ({ get: vi.fn() }));
const adapters = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('@ks/server/adapters.mts', () => ({
  appAdapters: () => adapters.current,
}));

import { seedTrees } from '@ks/app/__tests__/pin-trees';
import { GET } from '@ks/app/data/parent-links/route';
import { openTree } from '@ks/server/trees/repository.mts';

// EXP-03, NFR-03, NFR-10. Data is synthetic.

const person = (n: number) =>
  `01900000-0000-7000-8000-0000000000b${n}` as never;

const relationship = (n: number) =>
  `01900000-0000-7000-9000-0000000000e${n}` as never;

const setup = async () => {
  const { sessions, store, tokens } = await seedTrees();

  adapters.current = { sessions, store };

  return {
    sessions,
    signInAs: (subject: 'a' | 'b') =>
      jar.get.mockReturnValue({ value: tokens[subject] }),
    store,
    tokens,
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  jar.get.mockReturnValue(undefined);
});

describe('GET /data/parent-links', () => {
  // NFR-03
  it('answers 401 with no body when there is no session', async () => {
    await setup();

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  // EXP-03
  it('sends only the biological and the adoptive link, with two fields (D1)', async () => {
    const { sessions, signInAs, store, tokens } = await setup();
    const opened = await openTree({ sessions, store }, tokens.a);

    if (!opened.ok) {
      throw new Error('open failed');
    }

    for (const n of [1, 2, 3, 4, 5]) {
      await opened.value.persons.create({
        givenNames: 'Bo',
        id: person(n),
        surname: 'Smit a',
      } as never);
    }

    const link = (n: number, child: number, subtype: string) =>
      opened.value.relationships.create({
        childId: person(child),
        id: relationship(n),
        parentId: person(1),
        subtype,
        type: 'parent',
      } as never);

    await link(1, 2, 'biological');
    await link(2, 3, 'adoptive');
    await link(3, 4, 'step');
    await opened.value.relationships.create({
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
    const { sessions, signInAs, store, tokens } = await setup();
    const opened = await openTree({ sessions, store }, tokens.b);

    if (!opened.ok) {
      throw new Error('open failed');
    }

    await opened.value.persons.create({
      givenNames: 'Bo',
      id: person(2),
      surname: 'Smit b',
    } as never);
    await opened.value.relationships.create({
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
  it('sets Cache-Control to private, no-store', async () => {
    const { signInAs } = await setup();

    signInAs('a');

    expect((await GET()).headers.get('Cache-Control')).toBe(
      'private, no-store'
    );
  });

  // NFR-03
  it('answers 500 with no body and logs the error name only when a read throws', async () => {
    const { signInAs, store } = await setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    signInAs('a');
    adapters.current = {
      ...(adapters.current as object),
      store: {
        ...store,
        listRelationships: async () => {
          throw new TypeError('Ana Smit, born 1820');
        },
      },
    };

    const response = await GET();

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('');
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/Ana|Smit|1820/);
    expect(JSON.stringify(error.mock.calls)).toContain('TypeError');
  });
});
