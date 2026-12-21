import { afterAll, vi } from 'vitest';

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
