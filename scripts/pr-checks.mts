import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { z } from 'zod';

import type { Changed, Gh, PrChecksDeps } from '#ks/scripts/types.ts';

import { ghList } from '#ks/scripts/gh-list.mts';
import { notFound } from '#ks/scripts/gh-not-found.mts';
import { tablePaths, tableRows } from '#ks/scripts/hand-back.mts';
import { TYPES, withoutComments } from '#ks/scripts/issue-status.mts';

// Runs on a pull request (ci-pr-checks.yml): five rules that the PR template and .claude/rules/topics/pull-requests.md
// state in prose. Each problem is one line in the job summary and in the log; the exit code is 1
// if a check fails. A failed API call fails the check that needs it and the others still run.
// The PR call is the exception: each check needs the body, the labels or the branch.
// The workflow runs this file from the base commit, so a PR cannot change the rules that judge it.
// Usage: node scripts/pr-checks.mts <PR number>, with GH_REPO set.

export const CAP = 660;

// A check returns its failure lines; an empty list is a pass.
type Check = (ctx: Ctx) => string[];

type Ctx = {
  approved: () => string[];
  files: () => Changed[];
  gh: Gh;
  plans: () => string[];
  repo: string;
  view: View;
};

type View = {
  baseRefOid: string;
  body: string;
  headRefName: string;
  headRefOid: string;
  labels: { name: string }[];
};

export const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const PLAN = /^plans\/.+\.md$/;
const SKIPPED_BRANCHES = [
  /^bot\/update-action-pins$/,
  /^revert-/,
  /^dependabot\//,
];
// The Size check counts each line under __tests__/ and e2e/ as test code.
const TEST_FILE = /(?:^|\/)__tests__\/|^e2e\//;
// The Edited tests check guards each file that holds an expected value: a test or spec, its snapshot
// (`vitest -u` rewrites it) and a contract suite that two adapters run. A helper or a fixture has none.
const TEST_NAMES = [
  /\.(?:test|spec)\.[cm]?[jt]sx?$/,
  /(?:^|\/)__snapshots__\/[^/]+\.snap$/,
  /(?:^|\/)__tests__\/[^/]*contract[^/]*\.ts$/,
];
// The first line of the commit that approves a plan (scripts/agent-approve.mts and a local session write it).
const APPROVAL = /^plan\([^)]+\): approved by @\S+$/;
const TESTS_ACCEPTED = 'tests: accepted';
const EDITED = ['modified', 'removed', 'renamed', 'changed'];
const SECTIONS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;
const UNCOUNTED = [
  /^package-lock\.json$/,
  /^data\//,
  /^plans\//,
  /^design\/canvas\//,
  /^design\/source\//,
  /^design\/[^/]*\.jpg$/,
  /^design\/cards\//,
  /^eslint-suppressions\.json$/,
];

const paths = ({ filename, previous_filename }: Changed): string[] =>
  previous_filename === undefined ? [filename] : [filename, previous_filename];

const encode = (path: string): string =>
  path.split('/').map(encodeURIComponent).join('/');

const raw = (gh: Gh, repo: string, path: string, ref: string): string =>
  gh([
    'api',
    '-H',
    'Accept: application/vnd.github.raw+json',
    `repos/${repo}/contents/${encode(path)}?ref=${ref}`,
  ]);

const asToken = (name: string): RegExp =>
  new RegExp(
    `(?<![\\w@/.-])${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w/-]|\\.\\w)`
  );

// Runs a call and changes a throw to a failure line.
const attempt = <T,>(
  check: string,
  call: string,
  action: () => T
): { error: string } | { value: T } => {
  try {
    return { value: action() };
  } catch (error) {
    return { error: `${check}: ${call} failed: ${(error as Error).message}` };
  }
};

// Reads the changed files for a check that needs them. A failed call is that check's failure line.
const needing =
  (name: string, check: (ctx: Ctx, files: Changed[]) => string[]): Check =>
  ctx => {
    const read = attempt(name, 'reading the files', ctx.files);

    return 'error' in read ? [read.error] : check(ctx, read.value);
  };

// The files call is a diff from the merge base, so the base copy of a file is the one there.
// The tip of the base branch also holds what the base branch changed after the branch point.
const baseOf = (
  check: string,
  gh: Gh,
  repo: string,
  view: View
): { error: string } | { value: string } =>
  attempt(check, 'finding the merge base', () =>
    gh([
      'api',
      '--jq',
      '.merge_base_commit.sha',
      `repos/${repo}/compare/${view.baseRefOid}...${view.headRefOid}?per_page=1`,
    ]).trim()
  );

// Reads the base and head copies of a file that the diff changes. A list is the check's result:
// empty if the diff does not change the file, or the failure line of a call.
const bothCopies = <T,>(
  check: string,
  path: string,
  read: (ref: string) => T,
  { gh, repo, view }: Ctx,
  files: Changed[]
): { base: T; head: T } | string[] => {
  if (!files.some(file => paths(file).includes(path))) {
    return [];
  }

  const mergeBase = baseOf(check, gh, repo, view);

  if ('error' in mergeBase) {
    return [mergeBase.error];
  }

  const found = attempt(check, `reading ${path}`, () => ({
    base: read(mergeBase.value),
    head: read(view.headRefOid),
  }));

  return 'error' in found ? [found.error] : found.value;
};

/** The unique issue numbers of the `Closes #n` lines of a PR body, after `withoutComments` removes the comments. */
export const closedNumbers = (body: string): string[] => [
  ...new Set(
    Array.from(
      withoutComments(body).matchAll(/\bCloses\s+#(\d+)\b/gi),
      ([, number]) => number
    )
  ),
];

type ClosedIssue = {
  body: string;
  issueType: { name: string } | null;
  state: string;
};

/** The named fields of an issue, read with `gh issue view`. */
export const readIssue = <K extends keyof ClosedIssue>(
  gh: Gh,
  number: string,
  fields: K[]
): Pick<ClosedIssue, K> =>
  JSON.parse(gh(['issue', 'view', number, '--json', fields.join(',')]));

const closes = ({ gh, view }: Ctx): string[] => {
  const numbers = closedNumbers(view.body);

  if (numbers.length !== 1) {
    return [
      `Closes: the PR body holds ${numbers.length} \`Closes #n\` lines; it needs exactly one.`,
    ];
  }

  const [number] = numbers;
  const issue = attempt('Closes', `reading issue #${number}`, () =>
    readIssue(gh, number, ['state', 'issueType'])
  );

  if ('error' in issue) {
    return [issue.error];
  }

  const { issueType, state } = issue.value;
  const type = issueType?.name ?? '';

  return [
    ...(state === 'OPEN' ? [] : [`Closes: issue #${number} is not open.`]),
    ...(TYPES.includes(type)
      ? []
      : [
          `Closes: issue #${number} has the Type "${type}", not Spec, Bug or Chore.`,
        ]),
  ];
};

// An edited test needs a row in the plan as the tech lead approved it. The head copy of the plan
// does not count: the build agent can write a row into it.
const editedTests = ({ approved, view }: Ctx, files: Changed[]): string[] => {
  const edited = files.filter(
    ({ filename, previous_filename, status }) =>
      EDITED.includes(status) &&
      [filename, previous_filename].some(path =>
        TEST_NAMES.some(name => name.test(path ?? ''))
      )
  );

  if (
    edited.length === 0 ||
    view.labels.some(({ name }) => name === TESTS_ACCEPTED)
  ) {
    return [];
  }

  const listed = attempt(
    'Edited tests',
    'reading the plans',
    () => new Set(approved().flatMap(tablePaths))
  );

  if ('error' in listed) {
    return [listed.error];
  }

  return edited
    .filter(file => !paths(file).some(path => listed.value.has(path)))
    .map(
      ({ filename }) =>
        `Edited tests: \`${filename}\` is edited, but the approved plan's Files that change table does not list it. The tech lead can accept it with the \`${TESTS_ACCEPTED}\` label.`
    );
};

const names = (json: string): Set<string> => {
  const parsed = JSON.parse(json) as Record<string, Record<string, string>>;

  return new Set(SECTIONS.flatMap(key => Object.keys(parsed[key] ?? {})));
};

// The lines under `## Deviations` that start with "Big:".
const bigLines = (plan: string): string[] => {
  const lines = plan.split(/\r?\n/);
  const start = lines.findIndex(line => /^##\s+Deviations\s*$/.test(line));

  if (start < 0) {
    return [];
  }

  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => /^#{1,2}\s/.test(line));

  return (end < 0 ? rest : rest.slice(0, end))
    .map(line => line.trim().replace(/^[-*]\s+/, ''))
    .filter(line => line.startsWith('Big:'));
};

const newDependencies = (ctx: Ctx, files: Changed[]): string[] => {
  const { gh, plans, repo } = ctx;
  const found = bothCopies(
    'New dependencies',
    'package.json',
    ref => names(raw(gh, repo, 'package.json', ref)),
    ctx,
    files
  );

  if (Array.isArray(found)) {
    return found;
  }

  const added = [...found.head].filter(name => !found.base.has(name));

  if (added.length === 0) {
    return [];
  }

  const text = attempt('New dependencies', 'reading the plans', () => {
    const all = plans();

    return {
      big: all.flatMap(bigLines),
      cells: all.flatMap(plan =>
        tableRows(plan)
          .filter(([first]) => first.includes('`package.json`'))
          .map(cells => cells.join('|'))
      ),
    };
  });

  if ('error' in text) {
    return [text.error];
  }

  return added
    .filter(
      name =>
        ![...text.value.cells, ...text.value.big].some(line =>
          asToken(name).test(line)
        )
    )
    .map(
      name =>
        `New dependencies: \`${name}\` is a new dependency, but the plan names it in no \`package.json\` row and no Big: line.`
    );
};

// The lines that the Size check counts, and the part of them in test files.
export const counts = (
  files: Changed[]
): { counted: number; tests: number } => {
  const sum = (list: Changed[]): number =>
    list.reduce(
      (total, { additions, deletions }) => total + additions + deletions,
      0
    );
  const counted = files.filter(
    ({ filename }) => !UNCOUNTED.some(re => re.test(filename))
  );

  return {
    counted: sum(counted),
    tests: sum(counted.filter(({ filename }) => TEST_FILE.test(filename))),
  };
};

const size = ({ view }: Ctx, files: Changed[]): string[] => {
  const { counted } = counts(files);

  return counted <= CAP ||
    view.labels.some(({ name }) => name === 'size: accepted')
    ? []
    : [
        `Size: ${counted} changed lines, over the cap of ${CAP}. A collaborator can accept the size with the \`size: accepted\` label.`,
      ];
};

const SUPPRESSIONS = 'eslint-suppressions.json';

const book = z.record(
  z.string(),
  z.record(z.string(), z.object({ count: z.number() }))
);

type Book = z.output<typeof book>;

// A missing file is an empty book: a new file counts from zero, and a deleted file passes.
const readBook = (gh: Gh, repo: string, ref: string): Book => {
  try {
    return book.parse(JSON.parse(raw(gh, repo, SUPPRESSIONS, ref)));
  } catch (error) {
    if (notFound(error)) {
      return {};
    }

    throw error;
  }
};

// A failure line for each file and rule whose head count is above its base count.
export const raised = (base: Book, head: Book): string[] =>
  Object.entries(head).flatMap(([file, rules]) =>
    Object.entries(rules)
      .map(([rule, { count }]) => ({
        count,
        file,
        previous: base[file]?.[rule]?.count ?? 0,
        rule,
      }))
      .filter(({ count, previous }) => count > previous)
      .map(
        ({ count, file: name, previous, rule }) =>
          `Suppressions: \`${name}\` has ${rule} ${count} times, up from ${previous}. Fix the new error, or give it an \`eslint-disable\` comment with its reason.`
      )
  );

const suppressions = (ctx: Ctx, files: Changed[]): string[] => {
  const found = bothCopies(
    'Suppressions',
    SUPPRESSIONS,
    ref => readBook(ctx.gh, ctx.repo, ref),
    ctx,
    files
  );

  return Array.isArray(found) ? found : raised(found.base, found.head);
};

const CHECKS: [string, Check][] = [
  ['Closes', closes],
  ['Edited tests', needing('Edited tests', editedTests)],
  ['New dependencies', needing('New dependencies', newDependencies)],
  ['Size', needing('Size', size)],
  ['Suppressions', needing('Suppressions', suppressions)],
];

// `from` is the index in CHECKS of the first skipped check. If the files cannot be read, the
// checks that need them report that, so a diff of only plans is not known to be one.
const skip = ({
  files,
  view,
}: Ctx): { from: number; reason: string } | undefined => {
  if (SKIPPED_BRANCHES.some(re => re.test(view.headRefName))) {
    return { from: 0, reason: `the head branch is \`${view.headRefName}\`` };
  }

  const read = attempt('Skip', 'reading the files', files);

  return 'value' in read &&
    read.value.every(file =>
      paths(file).every(path => path.startsWith('plans/'))
    )
    ? { from: 1, reason: 'each changed path is under `plans/`' }
    : undefined;
};

type PrCommit = { commit: { message: string }; sha: string };

// A plan at the last approval commit of the PR, one text for each name. A PR with no approval
// commit, or a plan that the commit lacks (a 404), gives an empty text: it approves no row.
const approvedPlans = (
  gh: Gh,
  repo: string,
  pr: string,
  names: string[]
): string[] => {
  const approval = ghList<PrCommit>(gh, `repos/${repo}/pulls/${pr}/commits`)
    .filter(({ commit }) => APPROVAL.test(commit.message.split(/\r?\n/)[0]))
    .at(-1);

  return names.map(name => {
    if (approval === undefined) {
      return '';
    }

    try {
      return raw(gh, repo, name, approval.sha);
    } catch (error) {
      if (notFound(error)) {
        return '';
      }

      throw error;
    }
  });
};

const context = (pr: string, repo: string, gh: Gh): Ctx | string => {
  const loaded = attempt('PR checks', 'reading the PR', (): View =>
    JSON.parse(
      gh([
        'pr',
        'view',
        pr,
        '--json',
        'body,labels,headRefName,baseRefOid,headRefOid',
      ])
    )
  );

  if ('error' in loaded) {
    return loaded.error;
  }

  const view = loaded.value;
  let changed: Changed[] | undefined;
  let cached: string[] | undefined;
  let approved: string[] | undefined;
  const files = (): Changed[] =>
    (changed ??= ghList<Changed>(gh, `repos/${repo}/pulls/${pr}/files`));
  const planNames = (): string[] =>
    files()
      .filter(
        ({ filename, status }) => PLAN.test(filename) && status !== 'removed'
      )
      .map(({ filename }) => filename);

  return {
    approved: () => (approved ??= approvedPlans(gh, repo, pr, planNames())),
    files,
    gh,
    plans: () =>
      (cached ??= planNames().map(name =>
        raw(gh, repo, name, view.headRefOid)
      )),
    repo,
    view,
  };
};

// The summary lines: "- " starts a failure.
const report = (pr: string, repo: string, gh: Gh): string[] => {
  const ctx = context(pr, repo, gh);

  if (typeof ctx === 'string') {
    return [`- ${ctx}`];
  }

  const skipped = skip(ctx);

  return CHECKS.flatMap(([name, check], index) => {
    if (skipped !== undefined && index >= skipped.from) {
      return [`${name}: skipped, because ${skipped.reason}.`];
    }

    const found = check(ctx);

    return found.length === 0
      ? [`${name}: pass.`]
      : found.map(line => `- ${line}`);
  });
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  deps: PrChecksDeps
): number => {
  const [pr] = args;
  const repo = env.GH_REPO ?? '';

  if (!NUMBER.test(pr ?? '') || !REPO.test(repo)) {
    console.error(
      'Usage: pr-checks <PR number>, with GH_REPO=<owner>/<repo> set'
    );

    return 1;
  }

  const lines = report(pr, repo, deps.gh);
  const text = lines.join('\n');

  console.log(text);

  if (env.GITHUB_STEP_SUMMARY) {
    deps.append(env.GITHUB_STEP_SUMMARY, `${text}\n`);
  }

  return lines.some(line => line.startsWith('- ')) ? 1 : 0;
};

/* v8 ignore next 14 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2), process.env, {
    append: appendFileSync,
    gh: (args, input) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
      execFileSync('gh', args, {
        encoding: 'utf8',
        input,
        maxBuffer: 16 * 1024 * 1024,
      }),
  });
}
