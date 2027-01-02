import type { Env, RenderReadyDeps } from '#ks/scripts/types.ts';

import { attempter } from '#ks/scripts/attempter.mts';
import { ghCli } from '#ks/scripts/gh-cli.mts';

// This script runs at the end of design-agent-shots.yml (the `finish` job). A build, in CI or in a local session, that changed
// design/canvas/ gives its PR the label `ready-after-render` and leaves it a draft. After a good run
// this script marks each such PR of the branch ready and removes the label. After a failed run it
// posts one comment with the run link, and the PR keeps the label for the next run.
// The workflow runs this file from main, so a branch cannot change the script that marks it ready.
// A failed `gh` call is logged and the exit code is 1.
// Usage: node scripts/render-ready.mts <branch> <result> <run URL>, with GH_REPO set.

export const LABEL = 'ready-after-render';

type Pr = { isDraft: boolean; labels: { name: string }[]; number: number };

const REPO = /^[\w.-]+\/[\w.-]+$/;
const RUN_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+/;

// The open PRs of the branch that carry the label.
const labelled = (gh: RenderReadyDeps['gh'], branch: string): Pr[] =>
  (
    JSON.parse(
      gh([
        'pr',
        'list',
        '--head',
        branch,
        '--state',
        'open',
        '--json',
        'number,isDraft,labels',
      ])
    ) as Pr[]
  ).filter(({ labels }) => labels.some(({ name }) => name === LABEL));

const markReady = (
  gh: RenderReadyDeps['gh'],
  { isDraft, number }: Pr
): void => {
  if (isDraft) {
    gh(['pr', 'ready', String(number)]);
  }

  gh(['pr', 'edit', String(number), '--remove-label', LABEL]);
};

const comment = (
  gh: RenderReadyDeps['gh'],
  { number }: Pr,
  url: string
): void => {
  gh(
    ['pr', 'comment', String(number), '--body-file', '-'],
    `Design: Render snapshots failed, so the PR stays a draft with \`${LABEL}\`. Read the run: ${url}\n`
  );
};

export const run = (
  args: string[],
  env: Env,
  { gh }: RenderReadyDeps
): number => {
  const [branch, result, url] = args;

  if (
    !branch ||
    !result ||
    !RUN_URL.test(url ?? '') ||
    !REPO.test(env.GH_REPO ?? '')
  ) {
    console.error(
      'Usage: render-ready <branch> <result> <run URL>, with GH_REPO=<owner>/<repo> set'
    );

    return 1;
  }

  const { attempt, hasFailed } = attempter(
    (what: string, message) => `Render ready: ${what} failed: ${message}`
  );
  const prs = attempt('listing the PRs', () => labelled(gh, branch));

  for (const pr of prs ?? []) {
    if (result === 'success') {
      attempt(`marking #${pr.number} ready`, () => markReady(gh, pr));
    } else {
      attempt(`commenting on #${pr.number}`, () => comment(gh, pr, url));
    }
  }

  if (prs?.length === 0) {
    console.log(`Render ready: no PR of ${branch} has the label.`);
  }

  return prs === undefined || hasFailed() ? 1 : 0;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2), process.env, { gh: ghCli });
}
