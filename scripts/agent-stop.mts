import { execFileSync } from 'node:child_process';

import type { Gh } from '#ks/scripts/types.ts';

// Runs after `Run Claude Code` in claude-run.yml, with `if: always()`. A build that stopped before
// its last push (a timeout, a cancel or an error) keeps its row commits: this pushes them to the PR
// branch and comments on the PR. The next approval then builds only the rows with no commit.
// It does nothing for a run that is not a build, for a step that succeeded, and for a stop with no
// commit past the remote head (the safety net of claude-run.yml comments then).
// It never forces the push, and it sends only commits: work that the agent did not commit stays on
// the runner. A failed push is commented and the exit code is 1.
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

const stopLines = (
  outcome: string,
  count: number,
  subjects: string,
  limit: boolean
): string[] => [
  `The build stopped (step outcome: \`${outcome}\`). The run pushed ${plural(count)}:`,
  '',
  ...subjects.split('\n').map(subject => `- ${subject}`),
  '',
  ...(limit ? ['The run reached the 45-minute limit.'] : []),
  'Approve the plan again to build the remaining rows.',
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
        started > 0 && now() - started >= LIMIT_SECONDS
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
