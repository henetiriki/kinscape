import type { KnipConfig } from 'knip';

import { CONTROLS } from '@ks/lib/design/bundle.mts';

/** Scripts, `lib/design` and the controls bundle run outside the app, so knip counts them as production code. */
const config: KnipConfig = {
  entry: [
    'scripts/*.mts!',
    'lib/design/*.mts!',
    'server/db/migrate.mts!',
    ...CONTROLS.map(({ path }) => `${path}!`),
  ],
  ignore: [
    'design/canvas/**',
    'design/tokens.generated.ts',
    '.claude/skills/**',
    // No production file calls `offMapReasonOf` until the panel of #1480 does.
    'lib/domain/pins/off-map.mts',
  ],
  ignoreDependencies: [
    '@fontsource-variable/bricolage-grotesque',
    '@fontsource-variable/public-sans',
    '@fontsource/jetbrains-mono',
    'react-18',
    'react-dom-18',
  ],
  ignoreExportsUsedInFile: true,
  project: [
    '**/*.{js,mjs,cjs,jsx,ts,tsx,mts,cts}!',
    '!**/__tests__/**!',
    '!e2e/**!',
    '!knip.ts!',
  ],
  tags: ['-later'],
};

export default config;
