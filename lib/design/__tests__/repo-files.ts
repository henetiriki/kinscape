import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { trackedFiles } from '@ks/scripts/tracked-files.mts';

export const root = join(import.meta.dirname, '../../..');

/** The text of a file, from its path in the repo. */
export const read = (path: string) => readFileSync(join(root, path), 'utf8');

/** What `problemsOf` finds in the tracked files that `reads` accepts. Each check of the whole repo expects none. */
export const repoProblems = (
  reads: (file: string) => boolean,
  problemsOf: (file: string, text: string) => string[]
) =>
  trackedFiles()
    .filter(reads)
    .flatMap(file => problemsOf(file, read(file)));

/** What `problemsOf` finds in the tracked CSS modules, each with the path of its file. */
export const cssModuleProblems = (problemsOf: (css: string) => string[]) =>
  repoProblems(
    file => file.endsWith('.module.css'),
    (file, css) => problemsOf(css).map(problem => `${file}: ${problem}`)
  );
