import 'server-only';
import { join } from 'node:path';

import type { BoundaryData } from '@ks/lib/domain/boundaries/types.ts';

import { loadBoundaryData } from '@ks/server/boundaries/load.mts';

/** The repo's `data/` folder, read on the server. A bad file stops the build. */
export const loadAppData = (): BoundaryData => {
  const { data, errors } = loadBoundaryData(join(process.cwd(), 'data'));

  if (errors.length > 0) {
    throw new Error(`Boundary data is invalid:\n${errors.join('\n')}`);
  }

  return data;
};

let kept: BoundaryData | undefined;

/** `loadAppData`, once per server process: a request then parses no file (Scale rule). */
export const appData = (): BoundaryData => (kept ??= loadAppData());
