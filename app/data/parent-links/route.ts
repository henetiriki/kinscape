import { z } from 'zod';

import { answerOf, guarded } from '@ks/app/data/tree-route';
import { parentLinksOf } from '@ks/lib/domain/relationships/branch.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';

/**
 * The biological and adoptive parent links of the Viewer's Tree, as child id and parent id (EXP-03).
 * Step links and spouse links stay on the server.
 */
const linksOfTree = treeAction(z.undefined(), async tree =>
  ok(parentLinksOf(await tree.relationships.list()))
);

/** A request with no session gets 401 and no body. The Tree comes from the cookie, never from the request. */
export const GET = () =>
  guarded('Parent links route', async () =>
    (await currentSession()) === undefined
      ? new Response(null, { status: 401 })
      : answerOf(await linksOfTree(undefined))
  );
