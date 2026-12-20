import { execFileSync } from 'node:child_process';

import type { Gh, RollupItem, UpdateBranchPr } from '#ks/scripts/types.ts';

import ruleset from '#ks/scripts/github/ruleset-main.json' with { type: 'json' };

// Updates the branch of one ready auto-merge PR. `main` requires an up-to-date branch, and
// auto-merge does not update one. The bot token makes the push start the required checks.
// Usage: node scripts/update-branch.mts, with GH_REPO, GH_TOKEN (read) and BOT_TOKEN (write) set.
// It exits 0 after each outcome, so one bad PR never fails the run. It exits 1 on a bad
// environment or a failed list read. A failed call logs the exit status, not the error text.

const REPO = /^[\w.-]+\/[\w.-]+$/;
const FIELDS =
  'number,isDraft,isCrossRepository,autoMergeRequest,reviewDecision,mergeable,headRefOid,statusCheckRollup';
const PASSED = new Set(['NEUTRAL', 'SKIPPED', 'SUCCESS']);
const FAILED_STATE = new Set(['ERROR', 'FAILURE']);

export const REQUIRED: string[] = ruleset.rules
  .flatMap(rule => rule.parameters?.required_status_checks ?? [])
  .map(check => check.context);

const nameOf = (item: RollupItem): string =>
  item.__typename === 'CheckRun' ? item.name : item.context;

const failed = (item: RollupItem): boolean =>
  item.__typename === 'CheckRun'
    ? item.status === 'COMPLETED' && !PASSED.has(item.conclusion)
    : FAILED_STATE.has(item.state);

const done = (item: RollupItem): boolean =>
  item.__typename === 'CheckRun'
    ? item.status === 'COMPLETED'
    : item.state !== 'PENDING' && item.state !== 'EXPECTED';

const requiredItems = (pr: UpdateBranchPr): (RollupItem | undefined)[] =>
  REQUIRED.map(name =>
    pr.statusCheckRollup.find(item => nameOf(item) === name)
  );

// Each ready rule, except that `mergeable` can be UNKNOWN. GitHub returns UNKNOWN while it computes
// the value, such as just after an update. Such a PR can be in flight, but it gets no update.
const canBeInFlight = (pr: UpdateBranchPr): boolean =>
  !pr.isDraft &&
  !pr.isCrossRepository &&
  pr.autoMergeRequest !== null &&
  pr.reviewDecision === 'APPROVED' &&
  pr.mergeable !== 'CONFLICTING' &&
  !requiredItems(pr).some(item => item !== undefined && failed(item));

// A required check that is pending or has not reported.
const hasOpenCheck = (pr: UpdateBranchPr): boolean =>
  requiredItems(pr).some(item => item === undefined || !done(item));

// A ready PR always has auto-merge on.
const enabledAt = (pr: UpdateBranchPr): string =>
  (pr.autoMergeRequest as { enabledAt: string }).enabledAt;

const exitStatus = (error: unknown): string =>
  String((error as { status?: number }).status ?? 'unknown');

type Log = (line: string) => void;

const listPrs = (gh: Gh, log: Log): undefined | UpdateBranchPr[] => {
  try {
    return JSON.parse(
      gh([
        'pr',
        'list',
        '--base',
        'main',
        '--state',
        'open',
        '--limit',
        '100',
        '--json',
        FIELDS,
      ])
    );
  } catch (error) {
    log(
      `Update branch: the list read failed (exit status ${exitStatus(error)}).`
    );

    return undefined;
  }
};

const isBehind = (
  gh: Gh,
  repo: string,
  pr: UpdateBranchPr,
  log: Log
): boolean => {
  try {
    const out = gh([
      'api',
      `repos/${repo}/compare/main...${pr.headRefOid}`,
      '--jq',
      '.behind_by',
    ]);

    return Number(out.trim()) > 0;
  } catch (error) {
    log(
      `Update branch: the compare read of #${pr.number} failed (exit status ${exitStatus(error)}).`
    );

    return false;
  }
};

// Updates the PR with the earliest auto-merge. On a failure it tries the next PR.
const updateFirst = (bot: Gh, behind: UpdateBranchPr[], log: Log): void => {
  const order = [...behind].sort((a, b) =>
    enabledAt(a).localeCompare(enabledAt(b))
  );

  for (const pr of order) {
    try {
      bot(['pr', 'update-branch', String(pr.number)]);
      log(`Update branch: updated #${pr.number}.`);

      return;
    } catch (error) {
      log(
        `Update branch: the update of #${pr.number} failed (exit status ${exitStatus(error)}).`
      );
    }
  }
};

export const run = (
  env: Record<string, string | undefined>,
  gh: Gh,
  bot: Gh,
  log: (line: string) => void
): number => {
  const repo = env.GH_REPO ?? '';

  if (!REPO.test(repo) || !env.BOT_TOKEN) {
    console.error(
      'Usage: update-branch, with GH_REPO=<owner>/<repo> and BOT_TOKEN set'
    );

    return 1;
  }

  const prs = listPrs(gh, log);

  if (prs === undefined) return 1;

  const candidates = prs.filter(canBeInFlight);
  const behind = candidates.filter(pr => isBehind(gh, repo, pr, log));
  const inFlight = candidates.find(
    pr => !behind.includes(pr) && hasOpenCheck(pr)
  );

  if (inFlight) {
    log(
      `Update branch: #${inFlight.number} is up to date and its checks run. Stop.`
    );

    return 0;
  }

  const ready = behind.filter(pr => pr.mergeable === 'MERGEABLE');

  if (ready.length === 0) log('No ready PR is behind main.');

  updateFirst(bot, ready, log);

  return 0;
};

/* v8 ignore next 20 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const call =
    (token: string | undefined): Gh =>
    (args, input) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
      execFileSync('gh', args, {
        encoding: 'utf8',
        env: { ...process.env, GH_TOKEN: token },
        input,
        maxBuffer: 16 * 1024 * 1024,
      });

  process.exitCode = run(
    process.env,
    call(process.env.GH_TOKEN),
    call(process.env.BOT_TOKEN),
    console.log
  );
}
