import { join } from 'node:path';

import type { Env } from '#ks/scripts/types.ts';

import { withDirectDb } from '#ks/scripts/direct-db.mts';
import { createPgDb } from '#ks/server/db/database.mts';
import { migrate } from '#ks/server/db/migrate.mts';

const MIGRATIONS = join(
  import.meta.dirname,
  '..',
  'server',
  'db',
  'migrations'
);

/** Applies pending migrations over the direct connection (not the pooler); returns the exit code. */
export const run = async (
  env: Env,
  open: typeof createPgDb = createPgDb,
  dir: string = MIGRATIONS
): Promise<number> =>
  withDirectDb(env, open, async db => {
    const applied = await migrate(db, dir);

    console.log(
      applied.length === 0
        ? 'No pending migrations.'
        : `Applied: ${applied.join(', ')}`
    );

    return 0;
  });

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = await run(process.env);
}
