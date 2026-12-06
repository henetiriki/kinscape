import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  boardLines,
  localLines,
  typedLines,
} from '#ks/lib/design/exceptions.mts';
import { isSizeFile } from '#ks/lib/design/sizes.mts';

const TOKENS = 'design/kinscape.tokens.json';
const BOARD = /^design\/canvas\/project\/[^/]+\.dc\.html$/;

/** Reads the size files, the token file and the boards of `files` under `root`. It prints each exception: CSS local values, typed tokens, then board marks. */
export const run = (
  root: string,
  files: string[],
  print: (line: string) => void = console.log
): void => {
  const read = (file: string) => readFileSync(join(root, file), 'utf8');

  for (const file of files.filter(
    path => isSizeFile(path) && path.endsWith('.css')
  )) {
    localLines(file, read(file)).forEach(line => print(line));
  }

  typedLines(JSON.parse(read(TOKENS))).forEach(line => print(line));

  for (const file of files.filter(path => BOARD.test(path))) {
    boardLines(file, read(file)).forEach(line => print(line));
  }
};

/* v8 ignore next 8 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(path => path !== '' && existsSync(path));

  run(process.cwd(), files);
}
