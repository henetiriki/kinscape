import 'server-only';
import type { z } from 'zod';

import { cookies } from 'next/headers';

import type { AddressLookup } from '#ks/lib/domain/places/types.ts';
import type { Result } from '#ks/lib/domain/result/types.ts';
import type { TreeRepository } from '#ks/server/trees/types.ts';

import { err } from '#ks/lib/domain/result/result.mts';
import { appAdapters } from '#ks/server/adapters.mts';
import { SESSION_COOKIE } from '#ks/server/auth/sessions.mts';
import { openTree } from '#ks/server/trees/repository.mts';

/** The ports a body may use besides the Tree. `appAdapters` stays out of `app/` (scoping rule). */
type Ports = { lookup: AddressLookup };

/**
 * Wraps a Tree action: opens the Viewer's Tree from the request's cookie, parses the raw input,
 * runs the body with the Tree, the input and the ports. No caller passes a token or a Tree id. `not-found` and `invalid` join the body's
 * own errors; none throw.
 */
export const treeAction =
  <S extends z.ZodType, R, E>(
    schema: S,
    body: (
      repository: TreeRepository,
      input: z.output<S>,
      ports: Ports
    ) => Promise<Result<R, E>>
  ) =>
  async (input: unknown): Promise<Result<R, 'invalid' | 'not-found' | E>> => {
    const adapters = appAdapters();
    const opened = await openTree(
      adapters,
      (await cookies()).get(SESSION_COOKIE)?.value
    );

    if (!opened.ok) {
      return opened;
    }

    const parsed = schema.safeParse(input);

    if (!parsed.success) {
      return err('invalid');
    }

    return body(opened.value, parsed.data, { lookup: adapters.lookup });
  };
