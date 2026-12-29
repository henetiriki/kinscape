import type { Env } from '#ks/scripts/types.ts';

import { execText, localExit, localGh } from '#ks/scripts/gh-fetch.mts';
import { diskFiles, run } from '#ks/scripts/plan-new.mts';

// plan-new.mts with the fetch adapter, for a sandboxed local session (plans/chores/C1219).
// Usage: npm run plan:new:local -- <issue number> <slug>, with GH_TOKEN set.

/* v8 ignore start -- wiring of process, git and fs; gh-fetch.test.ts covers localGh and localExit */
// Piped stderr keeps a 404 off the terminal. The thrown error still holds it as `stderr`.
const exec = (command: string, args: string[], input?: string, env?: Env) =>
  execText(command, args, input, env, true);

process.exitCode = localExit(
  localGh(process.env, args => exec('git', args), exec),
  ({ gh }) =>
    run(process.argv.slice(2), {
      files: diskFiles,
      gh,
      git: args => exec('git', args),
    })
);
/* v8 ignore stop */
