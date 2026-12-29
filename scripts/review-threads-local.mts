import { readFileSync } from 'node:fs';

import { execText, localExit, localGh } from '#ks/scripts/gh-fetch.mts';
import { run } from '#ks/scripts/review-threads.mts';

// review-threads.mts with the fetch adapter, for a sandboxed local session (plans/chores/C1219).
// Usage: npm run review:threads:local -- list|resolve|reply <PR number> [<thread id>], with GH_TOKEN set.

/* v8 ignore start -- wiring of process, git and fs; gh-fetch.test.ts covers localGh and localExit */
process.exitCode = localExit(
  localGh(process.env, args => execText('git', args), execText),
  ({ gh, repo }) =>
    run(
      process.argv.slice(2),
      { ...process.env, GH_REPO: repo },
      gh,
      line => console.log(line),
      () => readFileSync(0, 'utf8')
    )
);
/* v8 ignore stop */
