import { execFileSync } from 'node:child_process';

import type { Gh } from '#ks/scripts/types.ts';

import { isHandBack, PLAN, tablePaths } from '#ks/scripts/hand-back.mts';

// Runs after `Run Claude Code` in claude-run.yml, with `if: always()`. A build that stopped before
// its last push (a timeout, a cancel or an error) keeps its row commits: this pushes them to the PR
// branch and comments on the PR. The next approval then builds only the rows with no commit.
// It does nothing for a run that is not a build, for a step that succeeded, and for a stop with no
// commit past the remote head (the safety net of claude-run.yml comments then).
// It never forces the push, and it sends only commits: work that the agent did not commit stays on
// the runner. It comments a failed push and exits 1.
// The `build(` commit subjects can list each path of the plan table that CI builds. The comment then
// says to finish the PR in a local session.
// Usage: node scripts/agent-stop.mts <PR number>, with GH_REPO, KIND (the run kind), OUTCOME (the
// outcome of the Claude step), REF (the PR branch) and CLAUDE_STARTED (epoch seconds) set. RUN_URL,
// if set to an https URL, ends the comment.

const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const BRANCH = /^\w[\w./-]*$/;
const RUN_URL = /^https:\/\/\S+$/;
const LIMIT_SECONDS = 45 * 60;

type Git = (args: string[]) => string;

const plural = (count: number): string =>
  `${count} commit${count === 1 ? '' : 's'}`;

const post = (gh: Gh, pr: string, lines: string[], runUrl: string): void => {
  gh(
    ['pr', 'comment', pr, '--body-file', '-'],
    [...lines, ...(RUN_URL.test(runUrl) ? ['', `[Run](${runUrl})`] : [])].join(
      '\n'
    )
  );
};

// The commits that the remote branch lacks, or none when the remote has no branch.
const unpushed = (
  git: Git,
  ref: string
): { count: number; subjects: string } => {
  const [remote] = git(['ls-remote', 'origin', `refs/heads/${ref}`]).split(
    /\s/
  );

  if (!remote) {
    return { count: 0, subjects: '' };
  }

  const range = `${remote}..HEAD`;

  return {
    count: Number(git(['rev-list', '--count', range]).trim()),
    subjects: git(['log', '--format=%s', '--reverse', range]).trim(),
  };
};

const APPROVE = 'Approve the plan again to build the remaining rows.';
const FINISH = 'Each row is built. Finish the PR in a local session.';

type Commit = { messageBody?: string; messageHeadline: string };

// `gh` cuts a long subject: the headline ends with `…`, and the body starts with `…` and the rest.
const subjectOf = ({ messageBody = '', messageHeadline }: Commit): string =>
  messageHeadline.endsWith('…') && messageBody.startsWith('…')
    ? `${messageHeadline.slice(0, -1)}${messageBody.slice(1).split('\n')[0]}`
    : messageHeadline;

// Whether the `build(` subjects list each path of the plan table that CI builds. A row can give the
// end of a path, so a listed path counts if it ends with the row's path. A table with no path gives
// false.
const listsEachRow = (plan: string, subjects: string[]): boolean => {
  const listed = subjects
    .filter(subject => subject.startsWith('build('))
    .flatMap(subject => subject.slice(subject.indexOf(': ') + 2).split(', '));
  const rows = tablePaths(plan).filter(path => !isHandBack(path));

  return (
    rows.length > 0 &&
    rows.every(row =>
      listed.some(path => path === row || path.endsWith(`/${row}`))
    )
  );
};

// Reads the plan that has the name of the branch, as the PR can change other plans too. A read that
// fails gives false, so the comment asks for an approval.
const eachRowBuilt = (
  gh: Gh,
  git: Git,
  pr: string,
  ref: string,
  pushed: string
): boolean => {
  try {
    const view: { commits: Commit[]; files: { path: string }[] } = JSON.parse(
      gh(['pr', 'view', pr, '--json', 'files,commits'])
    );
    const name = `/${ref.split('/').at(-1)}.md`;
    const plan = view.files.find(
      ({ path }) => PLAN.test(path) && path.endsWith(name)
    );

    if (!plan) {
      return false;
    }

    return listsEachRow(git(['show', `HEAD:${plan.path}`]), [
      ...view.commits.map(subjectOf),
      ...pushed.split('\n'),
    ]);
  } catch {
    return false;
  }
};

const stopLines = (
  outcome: string,
  count: number,
  subjects: string,
  limit: boolean,
  built: boolean
): string[] => [
  `The build stopped (step outcome: \`${outcome}\`). The run pushed ${plural(count)}:`,
  '',
  ...subjects.split('\n').map(subject => `- ${subject}`),
  '',
  ...(limit ? ['The run reached the 45-minute limit.'] : []),
  built ? FINISH : APPROVE,
];

const usageOk = (
  pr: string | undefined,
  repo: string,
  ref: string
): boolean => {
  if (NUMBER.test(pr ?? '') && REPO.test(repo) && BRANCH.test(ref)) {
    return true;
  }

  console.error(
    'Usage: agent-stop <PR number>, with GH_REPO=<owner>/<repo>, KIND, OUTCOME, REF and CLAUDE_STARTED set'
  );

  return false;
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  git: Git,
  now: () => number
): number => {
  const [pr] = args;
  const repo = env.GH_REPO ?? '';
  const ref = env.REF ?? '';

  if (!usageOk(pr, repo, ref)) {
    return 1;
  }

  const outcome = env.OUTCOME ?? '';
  const runUrl = env.RUN_URL ?? '';

  if (env.KIND !== 'build' || outcome === 'success') {
    return 0;
  }

  try {
    const { count, subjects } = unpushed(git, ref);

    if (count === 0) {
      console.log('No commit to push.');

      return 0;
    }

    git(['push', 'origin', `HEAD:refs/heads/${ref}`]);

    const started = Number(env.CLAUDE_STARTED);

    post(
      gh,
      pr as string,
      stopLines(
        outcome,
        count,
        subjects,
        started > 0 && now() - started >= LIMIT_SECONDS,
        eachRowBuilt(gh, git, pr as string, ref, subjects)
      ),
      runUrl
    );

    return 0;
  } catch (error) {
    const message = (error as Error).message;

    console.error(`#${pr}: ${message}`);

    try {
      post(
        gh,
        pr as string,
        [
          `The build stopped (step outcome: \`${outcome}\`). The push failed: ${message}`,
        ],
        runUrl
      );
    } catch (again) {
      console.error(`#${pr}: ${(again as Error).message}`);
    }

    return 1;
  }
};

/* v8 ignore next 20 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const exec = (command: string, args: string[], input?: string): string =>
    execFileSync(command, args, {
      encoding: 'utf8',
      input,
      maxBuffer: 16 * 1024 * 1024,
    });

  process.exitCode = run(
    process.argv.slice(2),
    process.env,
    (args, input) => exec('gh', args, input),
    args => exec('git', args),
    () => Math.floor(Date.now() / 1000)
  );
}
