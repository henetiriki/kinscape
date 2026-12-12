import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

import type { Gh } from '#ks/scripts/types.ts';

import { approve } from '#ks/scripts/approve-plan.mts';
import { isHandBack, LABEL, tablePaths } from '#ks/scripts/hand-back.mts';
import { PLAN } from '#ks/scripts/plan-path.mts';

// Records a plan's approval before any model runs (see claude-build.yml). An approver (the owner, or a
// login in `KINSCAPE_APPROVERS`) approved a draft plan PR; this reads the answers to its `## Decisions`
// from the approvers' reviews and PR comments
// (`D1: B`, `D1=B`, `D2: other, <text>`; the later of two answers wins), writes them and
// `Status: approved` into the plan, and commits `plan(<id>): approved by @<approver>` to the PR branch.
// A decision that no answer covers takes its `Recommended:` option, marked `recommended`, unless it is
// Blocking or has no letter (`approve` in approve-plan.mts).
//   open decision: comment which, commit nothing, `go=false`
//   plan already approved: change nothing, `go=true`
// A `hand-back` PR (.claude/rules/topics/scope.md#hand-back) whose plan table has a row that is not a hand-back
// path goes like any other: CI builds the other rows. If each row is a hand-back path, or the table
// has no row, it gets a comment that the tech lead builds it, and `go=false`: no build run starts.
// It is the one writer of the label for that approval: each issue the PR closes is set to
// `status: ready-for-agent` on `go=true` and `status: ready-for-dev` on `go=false`. It skips a
// `hand-back` PR on `go=false`, a `status: blocked` issue and one already on its target; a failed
// move is logged and changes neither `go` nor the exit code.
// Usage: node scripts/agent-approve.mts <PR number>, with GH_REPO, APPROVER (the review's author)
// and COMMIT (the commit the review approved) set. APPROVERS, if set, is `KINSCAPE_APPROVERS`:
// `login1,login2`, no spaces. A stop comment ends with a link to an https RUN_URL, if set.
// It writes `go=true` or `go=false` to $GITHUB_OUTPUT, and on `go=true` `head=<sha>`: the commit it
// made, or the PR head when the plan was already approved. The build checks out that commit and no
// other (claude-run.yml). A PR whose head is not COMMIT stops: the approver read another commit. A
// second review of the same commit, queued behind the first run, stops quietly (no comment, no
// label move, `go=false`): the plan is approved and the PR is ready, or its only commit since
// COMMIT is the approval.
// The commit goes through the Contents API with the plan's blob sha, so the PR head is never
// checked out and a plan that changed meanwhile is refused. A failed `gh` call is logged,
// `go=false` is written and the exit code is 1.
// Only text from an OWNER, or from a MEMBER or COLLABORATOR listed in APPROVERS, counts. The script
// ignores everything else on the PR.

/** What every step of a run shares: the PR, the repository and the ways to talk to GitHub. */
type Context = {
  approvers: string;
  footer: string[];
  gh: Gh;
  raw: string;
  repo: string;
  write: (line: string) => void;
};

type Item = {
  author: { login: string };
  authorAssociation: string;
  body: string;
};

/** The plan under approval, and the commit that the approver read. */
type Plan = {
  approver: string;
  commit: string;
  file: string;
  handBack: boolean;
  message: string;
  pr: Pr;
  sha: string;
  text: string;
  url: string;
};

type Pr = {
  comments: ({ createdAt: string } & Item)[];
  files: { path: string }[];
  headRefName: string;
  headRefOid: string;
  isDraft: boolean;
  labels: { name: string }[];
  reviews: ({ submittedAt: string } & Item)[];
};

const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const SHA = /^[0-9a-f]{40}$/;
const RUN_URL = /^https:\/\/\S+$/;
const AGENT = 'status: ready-for-agent';
const DEV = 'status: ready-for-dev';
const BLOCKED = 'status: blocked';
const ANSWER = /^[\s>*-]*D(\d+)\s*[:=]\s*(?:([a-z])\b|other\b[\s,:]*(\S.*))/i;
const START = /^[\s>*-]*D(\d+)\b/i;
const AGAIN =
  'Answer again in a new comment: the latest answer to a decision counts.';

const json = <T,>(gh: Gh, args: string[], input?: string): T =>
  JSON.parse(gh(args, input));

const list = (ids: string[]): string => ids.join(', ');

// Whether an approver wrote the text: the OWNER, or a MEMBER or COLLABORATOR whose login is a whole
// item of `approvers` (`login1,login2`). Logins match in lower case, as GitHub reads them.
export const counts = (
  { author, authorAssociation }: Pick<Item, 'author' | 'authorAssociation'>,
  approvers: string
): boolean =>
  authorAssociation === 'OWNER' ||
  (['COLLABORATOR', 'MEMBER'].includes(authorAssociation) &&
    approvers.toLowerCase().split(',').includes(author.login.toLowerCase()));

// The answers in the approvers' text, oldest first so a later one replaces an earlier one, as the
// arguments `approve` takes: `D1=B`, `D2=other: <text>`. A line that starts with `D<n>` and is no
// answer (`D2 B`) is `unreadable` until a later line answers D<n>: the decision must not take its
// recommended option then.
const answersFrom = (
  pr: Pr,
  approvers: string
): { answers: string[]; unreadable: string[] } => {
  const answers = new Map<string, string | undefined>();

  [
    ...pr.reviews.map(({ submittedAt, ...item }) => ({
      ...item,
      at: submittedAt,
    })),
    ...pr.comments.map(({ createdAt, ...item }) => ({
      ...item,
      at: createdAt,
    })),
  ]
    .filter(item => counts(item, approvers))
    .sort((a, b) => a.at.localeCompare(b.at))
    .flatMap(({ body }) => body.split(/\r?\n/))
    .forEach(line => {
      const [, id, letter, other] = ANSWER.exec(line) ?? [];
      const [, started] = START.exec(line) ?? [];

      if (id) {
        answers.set(
          `D${id}`,
          letter ? `D${id}=${letter}` : `D${id}=other: ${other.trim()}`
        );
      } else if (started) {
        answers.set(`D${started}`, undefined);
      }
    });

  return {
    answers: [...answers.values()].filter(answer => answer !== undefined),
    unreadable: [...answers].filter(([, answer]) => !answer).map(([id]) => id),
  };
};

const post = ({ footer, gh, raw }: Context, ...lines: string[]): void => {
  gh(
    ['pr', 'comment', raw, '--body-file', '-'],
    [...lines, ...footer].join('\n')
  );
};

// Nothing is committed and no model runs: tell the approver why, and what to do.
const comment = (context: Context, ...lines: string[]): void => {
  post(context, 'Not approved yet:', '', ...lines);
};

// A failed label move is logged against its PR or issue, so the others still go.
const attempt = (number: number | string, action: () => void): void => {
  try {
    action();
  } catch (error) {
    console.error(
      `#${number}: moving the label failed: ${(error as Error).message}`
    );
  }
};

// Moves one closed issue to the target label, unless it is blocked or already there.
const moveIssue = (gh: Gh, number: number, target: string): void => {
  const labels = json<{ labels: { name: string }[] }>(gh, [
    'issue',
    'view',
    String(number),
    '--json',
    'labels',
  ]).labels.map(({ name: label }) => label);

  if (labels.includes(BLOCKED) || labels.includes(target)) {
    return;
  }

  gh([
    'issue',
    'edit',
    String(number),
    ...labels
      .filter(label => label.startsWith('status: '))
      .flatMap(label => ['--remove-label', label]),
    '--add-label',
    target,
  ]);
};

// Sets the label of each issue that the PR closes in this repository.
const moveLabels = ({ gh, raw, repo }: Context, go: boolean): void => {
  const [owner, name] = repo.split('/');
  const pr = json<{
    closingIssuesReferences: {
      number: number;
      repository: { name: string; owner: { login: string } };
    }[];
    labels: { name: string }[];
  }>(gh, ['pr', 'view', raw, '--json', 'closingIssuesReferences,labels']);

  if (!go && pr.labels.some(({ name: label }) => label === LABEL)) {
    return;
  }

  pr.closingIssuesReferences
    .filter(
      ({ repository }) =>
        repository.name === name && repository.owner.login === owner
    )
    .forEach(({ number }) =>
      attempt(number, () => moveIssue(gh, number, go ? AGENT : DEV))
    );
};

// Writes the outcome, and on a go the commit to build, then sets each closed issue's label from it.
const finish = (context: Context, go: boolean, head = ''): void => {
  context.write(`go=${go}`);

  if (go) {
    context.write(`head=${head}`);
  }

  attempt(context.raw, () => moveLabels(context, go));
};

const stop = (context: Context, ...lines: string[]): number => {
  comment(context, ...lines);
  finish(context, false);

  return 0;
};

// The plan is approved at `head`. A `hand-back` PR whose plan has no row that CI can build goes to
// the tech lead (.claude/rules/topics/scope.md#hand-back), so no build run starts. This script already
// committed the approval, so a failed comment is not the catch's "Approve the plan again": log it and stop.
const proceed = (
  context: Context,
  handBack: boolean,
  head: string,
  text: string
): number => {
  const tech = handBack && tablePaths(text).every(isHandBack);

  if (tech) {
    try {
      post(
        context,
        'The plan is approved. This PR has `hand-back`, so the tech lead builds it (.claude/rules/topics/scope.md, hand-back rule); no build run starts.'
      );
    } catch (error) {
      console.error(`#${context.raw}: ${(error as Error).message}`);
      finish(context, false);

      return 1;
    }
  }

  finish(context, !tech, head);

  return 0;
};

// The head is not the commit the approver read.
const stopMoved = (context: Context, { commit, pr }: Plan): number =>
  stop(
    context,
    `- The approval is for \`${commit.slice(0, 7)}\`, but the branch is now at \`${pr.headRefOid.slice(0, 7)}\`. Approve the plan again.`
  );

const quiet = ({ write }: Context, { commit, file }: Plan): number => {
  console.log(
    `${file} was approved after the review's commit ${commit.slice(0, 7)}: nothing to do.`
  );
  write('go=false');

  return 0;
};

// Two quick approvals, where the second waits for the first run, build included: that
// run did the work, so there is nothing to tell or move. It built the plan, so the PR is
// ready (the event saw a draft), or it stopped with only its approval commit pushed. Any
// other moved head stops as a draft's does: the approver read another commit, and a build
// that failed after pushing needs the approval again. Only the fields needed come back:
// the comparison carries every commit and file diff.
const afterMovedHead = (context: Context, plan: Plan): number => {
  const { commit, message, pr } = plan;

  if (!pr.isDraft) {
    return quiet(context, plan);
  }

  const { first, status, total } = json<{
    first: string;
    status: string;
    total: number;
  }>(context.gh, [
    'api',
    `repos/${context.repo}/compare/${commit}...${pr.headRefOid}`,
    '--jq',
    '{status: .status, total: .total_commits, first: (.commits[0].commit.message // "")}',
  ]);

  return status === 'ahead' && total === 1 && first === message
    ? quiet(context, plan)
    : stopMoved(context, plan);
};

const alreadyApproved = (context: Context, plan: Plan): number => {
  const { commit, file, handBack, pr, text } = plan;

  if (pr.headRefOid !== commit) {
    return afterMovedHead(context, plan);
  }

  console.log(`${file} is already approved.`);

  return proceed(context, handBack, pr.headRefOid, text);
};

const recordApproval = (context: Context, plan: Plan): number => {
  const { approver, commit, file, handBack, message, pr, sha, text, url } =
    plan;

  if (pr.headRefOid !== commit) {
    return stopMoved(context, plan);
  }

  if (!/^- \*\*Status:\*\* draft\s*$/m.test(text)) {
    return stop(context, `- \`${file}\` has no \`- **Status:** draft\` line.`);
  }

  // An answer to a decision this draft no longer has (an earlier draft's) is skipped, not an error.
  const decisions = new Set(
    [...text.matchAll(/^\*\*(D\d+) · /gm)].map(([, id]) => id)
  );
  const read = answersFrom(pr, context.approvers);
  const unreadable = read.unreadable.filter(id => decisions.has(id));
  const answers = read.answers.filter(answer =>
    decisions.has(answer.split('=')[0])
  );

  if (unreadable.length > 0) {
    return stop(
      context,
      `- The answer to ${list(unreadable)} is not \`D<n>: <letter>\` or \`D<n>: other, <text>\`.`,
      '',
      AGAIN
    );
  }

  const result = approve(text, approver, answers, file);

  if (result.errors.length > 0) {
    return stop(
      context,
      ...result.errors.map(error => `- ${error}`),
      '',
      AGAIN
    );
  }

  if (result.open.length > 0) {
    return stop(
      context,
      `- No answer yet for ${list(result.open)}.`,
      '',
      'Reply on this PR as `D1: B` or `D2: other, <your answer>`, then approve the plan again.'
    );
  }

  const made = json<{ commit: { sha: string } }>(
    context.gh,
    ['api', '--method', 'PUT', url, '--input', '-'],
    JSON.stringify({
      branch: pr.headRefName,
      content: Buffer.from(result.text).toString('base64'),
      message,
      sha,
    })
  ).commit.sha;

  console.log(`Recorded the approval of ${file} by @${approver} as ${made}.`);

  return proceed(context, handBack, made, result.text);
};

// Reads the PR and its one plan, then approves it or says why not.
const decide = (context: Context, approver: string, commit: string): number => {
  const { gh, raw, repo } = context;
  const pr = json<Pr>(gh, [
    'pr',
    'view',
    raw,
    '--json',
    'files,headRefName,headRefOid,isDraft,labels,reviews,comments',
  ]);
  const plans = pr.files
    .map(({ path }) => path)
    .filter(path => PLAN.test(path));

  if (plans.length !== 1) {
    return stop(
      context,
      `- A plan PR has exactly one plan file under \`plans/\`; this one has ${plans.length}.`
    );
  }

  const [file] = plans;
  const url = `repos/${repo}/contents/${file}`;
  const { content, sha } = json<{ content: string; sha: string }>(gh, [
    'api',
    '--method',
    'GET',
    url,
    '-f',
    `ref=${pr.headRefOid}`,
  ]);
  const text = Buffer.from(content, 'base64').toString('utf8');
  const plan: Plan = {
    approver,
    commit,
    file,
    handBack: pr.labels.some(({ name }) => name === LABEL),
    message: `plan(${file.replace(/^.*\//, '').split('-')[0]}): approved by @${approver}`,
    pr,
    sha,
    text,
    url,
  };

  return /^- \*\*Status:\*\* approved\s*$/m.test(text)
    ? alreadyApproved(context, plan)
    : recordApproval(context, plan);
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  write: (line: string) => void
): number => {
  const [raw] = args;
  const repo = env.GH_REPO ?? '';
  const approver = env.APPROVER ?? '';
  const commit = env.COMMIT ?? '';

  if (
    !NUMBER.test(raw ?? '') ||
    !REPO.test(repo) ||
    !LOGIN.test(approver) ||
    !SHA.test(commit)
  ) {
    console.error(
      'Usage: agent-approve <PR number>, with GH_REPO=<owner>/<repo>, APPROVER=<login> and COMMIT=<sha> set'
    );

    return 1;
  }

  const runUrl = env.RUN_URL ?? '';
  const footer = RUN_URL.test(runUrl) ? ['', `[Run](${runUrl})`] : [];
  const context: Context = {
    approvers: env.APPROVERS ?? '',
    footer,
    gh,
    raw,
    repo,
    write,
  };

  try {
    return decide(context, approver, commit);
  } catch (error) {
    console.error(`#${raw}: ${(error as Error).message}`);
    finish(context, false);

    // The approver then sees more than a red job. The likeliest failure is a plan that changed meanwhile.
    try {
      comment(
        context,
        '- A GitHub call failed (the plan may have changed meanwhile). Approve the plan again.'
      );
    } catch (again) {
      console.error(`#${raw}: ${(again as Error).message}`);
    }

    return 1;
  }
};

/* v8 ignore next 11 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const output = process.env.GITHUB_OUTPUT;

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
    line => (output ? appendFileSync(output, `${line}\n`) : console.log(line))
  );
}
