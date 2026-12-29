import type { Env } from '#ks/scripts/types.ts';
import type { createPgDb } from '#ks/server/db/database.mts';

import { parseDirectUrl } from '#ks/server/env.mts';

/** Runs `work` over the direct connection (not the pooler), then closes it. Returns the exit code. */
export const withDirectDb = async (
  env: Env,
  open: typeof createPgDb,
  work: (db: ReturnType<typeof createPgDb>) => Promise<void>
): Promise<number> => {
  const url = parseDirectUrl(env);

  if (url === undefined) {
    console.error('Missing environment variable: KINSCAPE_DATABASE_DIRECT_URL');

    return 1;
  }

  const db = open(url);

  try {
    await work(db);

    return 0;
  } finally {
    await db.destroy();
  }
};
