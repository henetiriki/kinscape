import { boundaryFile } from '@ks/lib/domain/map/features.mts';
import { appCoast, appData } from '@ks/server/boundaries/app-data';

/** `next build` runs `GET` once and keeps the body. The file needs no session (NFR-03). */
export const dynamic = 'force-static';

export const GET = () =>
  Response.json(boundaryFile(appData(), appCoast()), {
    headers: { 'content-type': 'application/geo+json' },
  });
