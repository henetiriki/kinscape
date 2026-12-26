import type { CanvasStale as Stale } from '#ks/scripts/types.ts';

import { checksums } from '#ks/scripts/design-system-publish.mts';

export const BUILD = '.design-system/project';
export const COPY = 'design/canvas/project/ds/kinscape';
const ASSETS = 'project/assets/';
const STEPS =
  'Run `npm run design-system` and `npm run design-system:copy`, then commit the copy.';

/** Each file that the build and the canvas copy hold differently, by path. The publish writes `assets/`, so it never counts. */
export const staleFiles = (
  build: Record<string, string>,
  copy: Record<string, string>
): Stale[] =>
  [...new Set([...Object.keys(build), ...Object.keys(copy)])]
    .filter(path => !path.startsWith(ASSETS))
    .toSorted()
    .flatMap((path): Stale[] => {
      const name = path.slice('project/'.length);

      if (!(path in copy)) {
        return [{ kind: 'missing', path: name }];
      }

      if (!(path in build)) {
        return [{ kind: 'extra', path: name }];
      }

      return build[path] === copy[path]
        ? []
        : [{ kind: 'differs', path: name }];
    });

/** The lines to print: one GitHub error annotation for each stale file, then the steps to run. The message holds the path because the job log shows only the message. */
export const report = (stale: Stale[]): string[] => [
  ...stale.map(
    ({ kind, path }) => `::error file=${COPY}/${path}::${path} ${kind}`
  ),
  STEPS,
];

/** Compares the two trees. Prints the report and returns 1 if any file is stale, else returns 0. */
export const run = (
  build: string,
  copy: string,
  print: (line: string) => void
): number => {
  const stale = staleFiles(checksums(build), checksums(copy));

  if (stale.length === 0) {
    return 0;
  }

  report(stale).forEach(print);

  return 1;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(BUILD, COPY, line => console.log(line));
}
