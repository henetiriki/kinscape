import { appendFileSync } from 'node:fs';

import type { Env } from '#ks/scripts/types.ts';

// Where a script's Markdown summary goes: the run page ($GITHUB_STEP_SUMMARY), or the terminal in a
// local run. Each summary script calls it, so they write the page the same way.
export const writeSummary = (env: Env, markdown: string): void => {
  if (env.GITHUB_STEP_SUMMARY) {
    appendFileSync(env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  } else {
    console.log(markdown);
  }
};
