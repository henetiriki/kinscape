import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { BUILD, COPY, staleFiles } from '#ks/scripts/canvas-copy-check.mts';
import { checksums } from '#ks/scripts/design-system-publish.mts';

// Writes the canvas copy of the design system from the build output (`npm run design-system`). It
// uses the stale list of canvas-copy-check.mts, so both scripts share one skip list: `assets/` and
// the two records stay as they are. A second run on the same inputs changes no file.
// Usage: node scripts/canvas-copy.mts

/** Copies each missing or changed file from `build` to `copy` and deletes each extra file. Returns the changed paths. */
export const writeCopy = (build: string, copy: string): string[] => {
  if (!existsSync(build)) {
    throw new Error(`${build} is missing: run \`npm run design-system\` first`);
  }

  mkdirSync(copy, { recursive: true });

  return staleFiles(checksums(build), checksums(copy)).map(({ kind, path }) => {
    if (kind === 'extra') {
      rmSync(join(copy, path));
    } else {
      mkdirSync(dirname(join(copy, path)), { recursive: true });
      copyFileSync(join(build, path), join(copy, path));
    }

    return `${kind} ${path}`;
  });
};

/* v8 ignore next 4 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const changes = writeCopy(BUILD, COPY);

  console.log(`Canvas copy: ${changes.length} file(s) changed.`);
}
