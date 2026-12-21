import { vi } from 'vitest';

import { personInputSchema } from '@ks/lib/domain/persons/schemas.mts';
import { memorySessions } from '@ks/server/auth/memory-sessions.mts';
import { startSession } from '@ks/server/auth/sessions.mts';
import { memoryStore } from '@ks/server/trees/memory-store.mts';

// The state that `people-page-mocks.ts` reads.
export const jar = { get: vi.fn() };
export const adapters = { current: undefined as unknown };
export const session = vi.fn();

type Scope = Omit<Parameters<Store['addPerson']>[0], 'person'>;
type Store = ReturnType<typeof memoryStore>;

/** Saves a Person with a random id, unless `fields` names one. */
export const addPerson = async (
  store: Store,
  scope: Scope,
  fields: Record<string, unknown>
) => {
  await store.addPerson({
    ...scope,
    person: personInputSchema.parse({ id: crypto.randomUUID(), ...fields }),
  });
};

/** Two Accounts, each with an empty Tree, in one memory store. */
export const seedAccounts = async () => {
  const store = memoryStore();
  const sessions = memorySessions();
  const accounts = [];

  for (const subject of ['a', 'b']) {
    const added = await store.addAccount({
      issuer: 'test',
      subject,
      treeName: `Tree ${subject}`,
    });

    if (!added.ok) throw new Error('setup failed');
    accounts.push(added.value);
  }

  const [a, b] = accounts;

  return { a, b, sessions, store };
};

/** Makes the cookie, the adapters and the session lookup those of the first Account. */
export const signInFirst = async ({
  a,
  sessions,
  store,
}: Awaited<ReturnType<typeof seedAccounts>>) => {
  adapters.current = { sessions, store };

  const token = await startSession(sessions, () => new Date(), {
    accountId: a.accountId,
    email: 'ada@example.test',
  });

  jar.get.mockReturnValue({ value: token });
  session.mockResolvedValue({
    accountId: a.accountId,
    email: 'ada@example.test',
  });

  return token;
};

/** Makes the page read `store` with the methods of `overrides` in place of its own. */
export const overrideStore = (store: Store, overrides: object) => {
  adapters.current = {
    ...(adapters.current as object),
    store: { ...store, ...overrides },
  };
};
