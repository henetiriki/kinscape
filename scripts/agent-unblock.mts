import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

import type { Gh } from '#ks/scripts/types.ts';

// Runs when an issue closes (claude-unblock.yml). For each issue it was blocking (GitHub's "blocked
// by" links) that has no other open blocker left:
//   - labelled `status: blocked`: say so, mention the repo owner, and swap the label for
//     `status: draft`, whatever its Type. The comment tells the owner to check the issue with
//     `/refine <spec|bug|chore> <the issue's own number>`. An Intent or an issue with no Type gets no command.
//   - a Spec (its issue Type) whose closed blocker's merged PR changed a path under
//     `design/canvas/`: the comment also says that the design change makes the Spec's size and checks stale.
//   - with an open PR that closes it (a plan PR whose build the gate stopped): comment on the PR
// Usage: node scripts/agent-unblock.mts <closed issue number>, with GH_REPO and GH_OWNER set.
// KINSCAPE_BOT_LOGIN, the agent App's login (`kinscape-agent[bot]`), is optional. If it is unset, the
// script trusts no bot.
// An https RUN_URL, if set, is linked at the end of each comment.
// With GITHUB_OUTPUT set it writes `unblocked=[{"number":8,"blockers":[5]}]`.
// The list holds each swapped issue whose author is the owner, a member, a collaborator or the bot.
// The comment on such an issue says that a refresh runs and tells the owner to wait for it.
// Each entry names the issues that blocked it. claude-unblock.yml refreshes each against main
// (.github/agent/refresh.md).
// If a `gh` call for one issue fails, the script logs it and sets exit code 1. This includes a read of a
// blocker's PR. That issue keeps `status: blocked`. The script continues with the other issues.

type Linked = {
  author_association?: string;
  labels?: { name: string }[];
  number: number;
  state: string;
  type?: { name: string } | null;
  user?: { login?: string };
};

const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const BOT = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}(?:\[bot\])?$/i;
const RUN_URL = /^https:\/\/\S+$/;
const TRUSTED = ['OWNER', 'MEMBER', 'COLLABORATOR'];
const DESIGN_PATH = 'design/canvas/';

type Pr = { closingIssuesReferences: { number: number }[]; number: number };

const api = (gh: Gh, path: string): Linked[] => JSON.parse(gh(['api', path]));

const open = (issues: Linked[]): Linked[] =>
  issues.filter(({ state }) => state === 'open');

const hasLabel = ({ labels }: Linked, name: string): boolean =>
  labels?.some(label => label.name === name) ?? false;

const prs = (gh: Gh, state: 'merged' | 'open', limit: number): Pr[] =>
  JSON.parse(
    gh([
      'pr',
      'list',
      '--state',
      state,
      '--limit',
      String(limit),
      '--json',
      'number,closingIssuesReferences',
    ])
  );

// The blockers with a merged PR that changed a path under `design/canvas/`. A blocker with no
// merged PR is not one. A failed `gh` call throws.
const designBlockers = (
  gh: Gh,
  repo: string,
  merged: Pr[],
  blockers: number[]
): number[] =>
  [...blockers]
    .sort((a, b) => a - b)
    .filter(blocker =>
      merged
        .filter(({ closingIssuesReferences }) =>
          closingIssuesReferences.some(({ number }) => number === blocker)
        )
        .some(({ number }) =>
          gh([
            'api',
            `repos/${repo}/pulls/${number}/files`,
            '--paginate',
            '--jq',
            '.[].filename',
          ])
            .split('\n')
            .some(path => path.startsWith(DESIGN_PATH))
        )
    );

// One check for the refresh list and for the wait lines, so they cannot disagree.
const trusted = (issue: Linked, bot: string): boolean =>
  TRUSTED.includes(issue.author_association ?? '') ||
  (bot !== '' && issue.user?.login === bot);

const waitLines = (owner: string): string[] => [
  'A refresh against `main` is running.',
  `@${owner}: wait for its comment.`,
];

// The `/refine` mode of each issue Type that has one. An Intent or an issue with no Type has none.
const REFINE: Record<string, string> = {
  Bug: 'bug',
  Chore: 'chore',
  Spec: 'spec',
};

const refineStep = ({ number, type }: Linked): string => {
  const mode = type ? REFINE[type.name] : undefined;

  return mode
    ? `run \`/refine ${mode} ${number}\` to check the issue`
    : 'check the issue';
};

// A trusted owner waits for the refresh comment, then acts; another owner acts at once.
const nextLines = (owner: string, refresh: boolean, step: string): string[] =>
  refresh
    ? [...waitLines(owner), '', `Then ${step}, and set the status.`]
    : [`@${owner}: ${step}. Then set the status.`];

const freedLines = (
  closed: number,
  design: number[],
  owner: string,
  issue: Linked,
  refresh: boolean
): string[] => {
  const blockers = design.map(number => `#${number}`).join(', ');

  return [
    `#${closed} is closed, so nothing blocks this any more. The label is now \`status: draft\`.`,
    ...(design.length > 0
      ? [
          `${blockers} changed the design in \`${DESIGN_PATH}\`, so this Spec needs a new size and a new check.`,
        ]
      : []),
    '',
    ...nextLines(owner, refresh, refineStep(issue)),
  ];
};

// Comments on a freed issue and swaps its `status: blocked` label for `status: draft`.
const swapLabel = (
  gh: Gh,
  comment: (thread: number, lines: string[]) => void,
  {
    closed,
    design,
    issue,
    owner,
    refresh,
  }: {
    closed: number;
    design: number[];
    issue: Linked;
    owner: string;
    refresh: boolean;
  }
): void => {
  comment(issue.number, freedLines(closed, design, owner, issue, refresh));
  gh([
    'issue',
    'edit',
    String(issue.number),
    '--remove-label',
    'status: blocked',
    '--add-label',
    'status: draft',
  ]);
};

/** What the work on each blocked issue shares. */
type Work = {
  bot: string;
  closed: number;
  comment: (thread: number, lines: string[]) => void;
  gh: Gh;
  mergedPrs: () => Pr[];
  openPrs: Pr[];
  owner: string;
  repo: string;
  unblocked: { blockers: number[]; number: number }[];
};

// Frees one issue that the closed issue blocked, if nothing else blocks it, and tells the PRs
// that close it.
const unblockIssue = (work: Work, issue: Linked): void => {
  const { bot, closed, comment, gh, mergedPrs, openPrs, owner, repo } = work;
  const blockedBy = api(
    gh,
    `repos/${repo}/issues/${issue.number}/dependencies/blocked_by`
  );
  const remaining = open(blockedBy);

  if (remaining.length > 0) {
    console.log(
      `#${issue.number} is still blocked by #${remaining[0].number}.`
    );

    return;
  }

  if (hasLabel(issue, 'status: blocked')) {
    const blockers = [
      ...new Set([closed, ...blockedBy.map(({ number }) => number)]),
    ];
    const design =
      issue.type?.name === 'Spec'
        ? designBlockers(gh, repo, mergedPrs(), blockers)
        : [];
    const refresh = trusted(issue, bot);

    swapLabel(gh, comment, { closed, design, issue, owner, refresh });
    console.log(`#${issue.number} is unblocked.`);

    if (refresh) {
      work.unblocked.push({ blockers, number: issue.number });
    }
  }

  for (const pr of openPrs.filter(({ closingIssuesReferences }) =>
    closingIssuesReferences.some(({ number }) => number === issue.number)
  )) {
    comment(pr.number, [
      `#${closed} is closed, so the Spec this PR closes (#${issue.number}) is no longer blocked.`,
      '',
      `@${owner}: approve the plan again if its build was stopped.`,
    ]);
    console.log(`Told PR #${pr.number}.`);
  }
};

// Comments on an issue or PR, with a link to the run at the end when `runUrl` looks like one.
const commenter =
  (gh: Gh, runUrl: string): Work['comment'] =>
  (thread, lines) => {
    const footer = RUN_URL.test(runUrl) ? ['', `[Run](${runUrl})`] : [];

    gh(
      ['issue', 'comment', String(thread), '--body-file', '-'],
      [...lines, ...footer].join('\n')
    );
  };

const writeOutput = (
  append: (file: string, text: string) => void,
  env: Record<string, string | undefined>,
  unblocked: Work['unblocked']
): void => {
  if (env.GITHUB_OUTPUT) {
    append(env.GITHUB_OUTPUT, `unblocked=${JSON.stringify(unblocked)}\n`);
  }
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  append: (file: string, text: string) => void
): number => {
  const [raw] = args;
  const repo = env.GH_REPO ?? '';
  const owner = env.GH_OWNER ?? '';
  const bot = env.KINSCAPE_BOT_LOGIN ?? '';

  if (
    !NUMBER.test(raw ?? '') ||
    !REPO.test(repo) ||
    !LOGIN.test(owner) ||
    (bot !== '' && !BOT.test(bot))
  ) {
    console.error(
      'Usage: agent-unblock <closed issue number>, with GH_REPO=<owner>/<repo> and GH_OWNER=<login> set'
    );

    return 1;
  }

  const closed = Number(raw);
  const comment = commenter(gh, env.RUN_URL ?? '');
  const unblocked: Work['unblocked'] = [];
  let failed = false;
  const output = (): void => writeOutput(append, env, unblocked);
  const blocking = open(
    api(gh, `repos/${repo}/issues/${closed}/dependencies/blocking`)
  );

  if (blocking.length === 0) {
    console.log(`#${closed} was not blocking an open issue.`);
    output();

    return 0;
  }

  const openPrs = prs(gh, 'open', 200);
  // The first freed Spec reads the list inside its `try`. A failed call leaves that Spec blocked.
  let merged: Pr[] | undefined;
  const mergedPrs = (): Pr[] => (merged ??= prs(gh, 'merged', 1000));

  const work: Work = {
    bot,
    closed,
    comment,
    gh,
    mergedPrs,
    openPrs,
    owner,
    repo,
    unblocked,
  };

  for (const issue of blocking) {
    try {
      unblockIssue(work, issue);
    } catch (error) {
      failed = true;
      console.error(`#${issue.number}: ${(error as Error).message}`);
    }
  }

  output();

  return failed ? 1 : 0;
};

/* v8 ignore next 13 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(
    process.argv.slice(2),
    process.env,
    (args, input) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
      execFileSync('gh', args, {
        encoding: 'utf8',
        input,
        maxBuffer: 16 * 1024 * 1024,
      }),
    appendFileSync
  );
}
