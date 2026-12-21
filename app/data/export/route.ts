import { z } from 'zod';

import { privateDownload } from '@ks/app/data/private-json';
import { guarded } from '@ks/app/data/tree-route';
import { exportReads } from '@ks/lib/domain/export/reads.mts';
import { exportFileName, exportZip } from '@ks/lib/domain/export/zip.mts';
import { todayDay } from '@ks/lib/domain/map/map-date.mts';
import { ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { currentSession } from '@ks/server/auth/current.mts';
import { appData } from '@ks/server/boundaries/app-data';

/** The zip of the Viewer's Tree, as a stream. The route reads the pages while the browser takes the bytes (NFR-04). */
const exportOfTree = treeAction(z.undefined(), async tree => {
  const day = todayDay();

  return ok(
    privateDownload(
      exportZip(exportReads(tree), appData(), day),
      exportFileName(day)
    )
  );
});

/** A request with no session, or no Tree, gets 401 and no body. The Tree comes from the cookie, never from the request. */
export const GET = () =>
  guarded('Export route', async () => {
    if ((await currentSession()) === undefined) {
      return new Response(null, { status: 401 });
    }

    const result = await exportOfTree(undefined);

    return result.ok ? result.value : new Response(null, { status: 401 });
  });
