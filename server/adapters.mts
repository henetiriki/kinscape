import 'server-only';

import type {
  SessionStore,
  SignInPort,
  ThrottleStore,
} from '#ks/lib/domain/auth/types.ts';
import type { AddressLookup } from '#ks/lib/domain/places/types.ts';
import type { TreeStore } from '#ks/lib/domain/trees/types.ts';

import { databaseSessions } from '#ks/server/auth/database-sessions.mts';
import { databaseThrottle } from '#ks/server/auth/database-throttle.mts';
import { FIXTURES } from '#ks/server/auth/fixtures.mts';
import { memorySessions } from '#ks/server/auth/memory-sessions.mts';
import { memorySignIn } from '#ks/server/auth/memory-sign-in.mts';
import { memoryThrottle } from '#ks/server/auth/memory-throttle.mts';
import { supabaseSignIn } from '#ks/server/auth/supabase-sign-in.mts';
import { SYNTHETIC } from '#ks/server/auth/synthetic.mts';
import { db } from '#ks/server/db/database.mts';
import { parseEnv } from '#ks/server/env.mts';
import { fakeLookup } from '#ks/server/lookup/fake-lookup.mts';
import { photonLookup } from '#ks/server/lookup/photon.mts';
import { databaseStore } from '#ks/server/trees/database-store.mts';
import { memoryStore } from '#ks/server/trees/memory-store.mts';

type Adapters = {
  lookup: AddressLookup;
  sessions: SessionStore;
  signIn: SignInPort;
  store: TreeStore;
  throttle: ThrottleStore;
};

// On `globalThis`, not in the module: Next bundles each route handler and page with its own copy of
// this module, and the memory adapters hold the sessions, so copies would not see each other's.
const shared = globalThis as { kinscapeAdapters?: Adapters };

/**
 * The sign-in port, session store, Tree store, throttle store and address lookup.
 * `KINSCAPE_MEMORY_ADAPTERS` makes the sign-in port and the three stores memory, adds the read-only fixture Accounts and
 * uses the fake lookup. Otherwise the database holds the sessions, Trees and throttle. Sign-in is
 * memory and the lookup is the fake under `KINSCAPE_MEMORY_SIGN_IN`. With it off, sign-in is
 * Supabase and the lookup is Photon. `parseEnv` refuses both flags on Vercel.
 */
export const appAdapters = (): Adapters => {
  if (shared.kinscapeAdapters === undefined) {
    const env = parseEnv(process.env);

    shared.kinscapeAdapters = env.memoryAdapters
      ? {
          lookup: fakeLookup(),
          sessions: memorySessions(),
          signIn: memorySignIn([SYNTHETIC, ...FIXTURES]),
          store: memoryStore(
            [
              {
                id: SYNTHETIC.accountId,
                issuer: SYNTHETIC.issuer,
                subject: SYNTHETIC.subject,
                trees: [{ id: SYNTHETIC.treeId, name: SYNTHETIC.treeName }],
              },
              ...FIXTURES.map(fixture => ({
                id: fixture.accountId,
                issuer: fixture.issuer,
                subject: fixture.subject,
                trees: [
                  {
                    id: fixture.treeId,
                    name: fixture.treeName,
                    persons: fixture.persons,
                    relationships: fixture.relationships,
                  },
                ],
              })),
            ],
            FIXTURES.map(fixture => fixture.treeId),
            FIXTURES.filter(fixture => fixture.failing).map(
              fixture => fixture.treeId
            )
          ),
          throttle: memoryThrottle(),
        }
      : {
          lookup: env.memorySignIn ? fakeLookup() : photonLookup(),
          sessions: databaseSessions(db()),
          signIn: env.memorySignIn
            ? memorySignIn([SYNTHETIC])
            : supabaseSignIn({
                key: env.supabasePublishableKey,
                url: env.supabaseUrl,
              }),
          store: databaseStore(db()),
          throttle: databaseThrottle(db()),
        };
  }

  return shared.kinscapeAdapters;
};
