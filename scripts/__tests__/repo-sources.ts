import { readFileSync } from 'node:fs';

import { TOP_LEVEL } from '@ks/scripts/safety.mts';
import { readSources } from '@ks/scripts/sources.mts';

// The source files that the NFR-10 rules read: the app folders and the top-level files.
export const repoSources = () => ({
  ...readSources(['app', 'features', 'lib', 'server']),
  ...Object.fromEntries(
    TOP_LEVEL.map(path => [path, readFileSync(path, 'utf8')])
  ),
});
