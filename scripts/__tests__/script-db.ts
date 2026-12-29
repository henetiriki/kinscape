import type { Kysely } from 'kysely';

import { afterAll, expect, vi } from 'vitest';

import type { Database } from '@ks/server/db/types.ts';

import { muteConsole } from '@ks/scripts/__tests__/console';
import { sharedTestDb } from '@ks/server/db/__tests__/pglite.ts';

// The shared test database of a script test, with a quiet console. `migrated` gives a fresh
// migrated database whose `destroy` does nothing, so the script under test can close it.
export const scriptDb = () => {
  const shared = sharedTestDb();

  muteConsole();
  afterAll(() => shared.close());

  return {
    migrated: async () => {
      const db = await shared.fresh();

      vi.spyOn(db, 'destroy').mockResolvedValue();

      return db;
    },
    shared,
  };
};

// Starts a script that opens `db`, and checks that it exits 0 and opens the direct URL once.
export const expectOpensDirectUrl = async (
  db: Kysely<Database>,
  start: (open: () => Kysely<Database>) => Promise<number>
) => {
  const open = vi.fn(() => db);

  expect(await start(open)).toBe(0);
  expect(open).toHaveBeenCalledExactlyOnceWith(
    'postgres://direct@localhost/db'
  );
};
