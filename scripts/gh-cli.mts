import { execFileSync } from 'node:child_process';

import type { Gh } from '#ks/scripts/types.ts';

/** The `Gh` of a script that runs from the command line: it calls the `gh` program. */
export const ghCli: Gh = (args, input) =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
  execFileSync('gh', args, {
    encoding: 'utf8',
    input,
    maxBuffer: 16 * 1024 * 1024,
  });
