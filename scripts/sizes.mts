import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { localValues } from '#ks/lib/design/local.mts';
import { isSizeFile } from '#ks/lib/design/sizes.mts';

/** Reads each size file of `files` under `root` and prints each local value. */
export const run = (
  root: string,
  files: string[],
  print: (line: string) => void = console.log
): number => {
  for (const file of files.filter(
    path => isSizeFile(path) && path.endsWith('.css')
  )) {
    for (const value of localValues(readFileSync(join(root, file), 'utf8'))) {
      print(`${file}:${value.line}: ${value.name} (${value.reason})`);
    }
  }

  return 0;
};

/* v8 ignore next 8 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(path => path !== '' && existsSync(path));

  process.exitCode = run(process.cwd(), files);
}
