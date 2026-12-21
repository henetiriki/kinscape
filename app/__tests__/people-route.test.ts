import { describe, expect, it } from 'vitest';

import { jar } from '@ks/__tests__/cookie-mocks';
import { PERSON, setupRoute } from '@ks/app/__tests__/pin-trees';
import {
  noSessionCase,
  noStoreCase,
  noTreeCase,
  readThrowsCase,
  readThrowsNonErrorCase,
} from '@ks/app/__tests__/route-cases';
import { GET } from '@ks/app/data/people/route';
import { personSummary } from '@ks/lib/domain/persons/dates.mts';
import { startSession } from '@ks/server/auth/sessions.mts';

// PIN-01, NFR-03, NFR-10. Data is synthetic.

describe('GET /data/people', () => {
  // NFR-03
  noSessionCase(GET);

  // PIN-01
  it('sends each Person as a summary with no notes', async () => {
    const { open, signInAs } = await setupRoute();
    const tree = await open('a');

    await tree.persons.create({
      givenNames: 'Bo',
      id: '01900000-0000-7000-8000-0000000000a2',
      notes: 'A secret family note',
      surname: 'Smit a',
    } as never);
    signInAs('a');

    const response = await GET();
    const body = (await response.json()) as Record<string, unknown>[];
    const listed = await tree.persons.list();

    expect(response.status).toBe(200);
    expect(body).toHaveLength(2);
    expect(body).toEqual(
      JSON.parse(JSON.stringify(listed.map(personSummary))) as unknown[]
    );
    expect(JSON.stringify(body)).not.toContain('notes');
    expect(JSON.stringify(body)).not.toMatch(/secret family note/);
    expect(body.map(person => person.id)).toContain(PERSON);
  });

  // PIN-01
  it('answers an empty list for a Tree with no Person', async () => {
    const { sessions, store } = await setupRoute();
    const added = await store.addAccount({
      issuer: 'test',
      subject: 'c',
      treeName: 'Tree c',
    });

    if (!added.ok) {
      throw new Error('setup failed');
    }

    const token = await startSession(sessions, () => new Date(), {
      accountId: added.value.accountId,
      email: 'c@example.test',
    });

    jar.get.mockReturnValue({ value: token });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  // NFR-10
  it('sends each Account only the Persons of its own Tree', async () => {
    const { signInAs } = await setupRoute();

    signInAs('a');

    const forA = JSON.stringify(await (await GET()).json());

    signInAs('b');

    const forB = JSON.stringify(await (await GET()).json());

    expect(forA).toContain('Smit a');
    expect(forA).not.toContain('Smit b');
    expect(forB).toContain('Smit b');
    expect(forB).not.toContain('Smit a');
  });

  // NFR-03
  noStoreCase(GET);

  // NFR-03
  noTreeCase(GET);

  // NFR-03
  readThrowsCase(GET, 'listPersons');

  // NFR-03
  readThrowsNonErrorCase(GET, 'listPersons', 'People route failed:');
});
