import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

import type { Changed, Gh } from '#ks/scripts/types.ts';

import { DESIGN_FILES, fontFiles } from '#ks/lib/design/system.mts';
import { ghList } from '#ks/scripts/gh-list.mts';

// This script runs on a pull request (claude-hand-back.yml): the marker of .claude/rules/topics/scope.md#hand-back.
// It adds the label `hand-back` when a path in the diff matches a pattern of HAND_BACK. It also adds
// the label when a path in the Files that change table of a changed plan matches HAND_BACK or is a
// design system input. The script reads the plan from the head commit as data. It does nothing for a
// fork or a PR that has the label. The workflow runs this file from the base commit, so a PR cannot
// change the list that judges it.
// A failed `gh` call is logged and the exit code is 1; a failed plan fetch skips that plan only.
// Usage: node scripts/hand-back.mts <PR number>, with GH_REPO set.

type PrFile = Pick<Changed, 'filename' | 'previous_filename' | 'status'>;

type View = {
  headRefOid: string;
  isCrossRepository: boolean;
  labels: { name: string }[];
};

// The paths that CI cannot build or that guard CI. The build has no `workflows` permission, and it
// writes main's copy over each rule file. The CI run denies each write under `.claude/skills/`. The
// files of .github/agent/ and CLAUDE.md steer each CI run or local session, so only the tech lead
// changes them.
// Every other path in .github/CODEOWNERS needs the tech lead's review at merge, and CI builds it.
export const HAND_BACK = [
  '.github/workflows/**',
  '.github/actions/**',
  '.github/CODEOWNERS',
  '.claude/settings*.json',
  '.claude/rules/**',
  'docs/patterns/**',
  'AGENTS.md',
  'CLAUDE.md',
  '.github/agent/**',
  '.claude/skills/**',
];

export const LABEL = 'hand-back';
const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const PLAN = /^plans\/.+\.md$/;
const SECTION = /^#{1,6}\s+Files that change\s*$/i;
const HEADING = /^#{1,6}\s/;

// A pattern as gitignore reads it: with a `/` in it, it matches from the root, otherwise it
// matches at any depth; it also matches everything below a directory. `*` stays inside one
// directory, and a closing `/**` takes the whole subtree.
const GLOBS = new Map([
  ['*', '[^/]*'],
  ['/**', '/.*'],
]);

const toRegExp = (pattern: string): RegExp => {
  const source = pattern.replace(
    /\/\*\*$|\*|[.+^${}()|?]/g,
    token => GLOBS.get(token) ?? `\\${token}`
  );

  return new RegExp(
    `^${pattern.includes('/') ? '' : '(?:.*/)?'}${source}(?:/.*)?$`
  );
};

const patterns = HAND_BACK.map(toRegExp);

export const isHandBack = (path: string): boolean =>
  patterns.some(re => re.test(path));

// The token file and a kse icon. A pattern, not a string: the token page names each module that reads the file.
const DESIGN_PATH =
  /^design\/(?:kinscape\.tokens\.json|source\/kse-[^/]+\.svg)$/;

// The repo-root path of each font file that app/layout.tsx loads. Its `path` literals start at app/.
export const fontPaths = (layout: string): string[] =>
  fontFiles(layout).map(({ path }) => posix.join('app', path));

// A design system input that the script can find: the tokens, a design file that lib/design/system.mts
// lists, a kse icon or a font file. CI edits the file, but the design system steps need a local session.
export const isDesignInput = (path: string, fonts: string[]): boolean =>
  DESIGN_PATH.test(path) || DESIGN_FILES.includes(path) || fonts.includes(path);

// The cells of each row of a plan's Files that change table.
export const tableRows = (plan: string): string[][] => {
  const lines = plan.split(/\r?\n/);
  const start = lines.findIndex(line => SECTION.test(line));

  if (start < 0) {
    return [];
  }

  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => HEADING.test(line));

  return (end < 0 ? rest : rest.slice(0, end))
    .map(line => line.trim())
    .filter(line => line.startsWith('|'))
    .map(line => line.split('|').slice(1));
};

// The first changed path, or the path a rename left, that is a hand-back path.
const inDiffPath = (files: PrFile[]): string | undefined =>
  files
    .flatMap(({ filename, previous_filename }) =>
      previous_filename === undefined
        ? [filename]
        : [filename, previous_filename]
    )
    .find(isHandBack);

const fetchPlan = (
  gh: Gh,
  repo: string,
  filename: string,
  ref: string
): string =>
  gh([
    'api',
    '-H',
    'Accept: application/vnd.github.raw+json',
    `repos/${repo}/contents/${filename.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`,
  ]);

// The changed plans that the PR keeps.
const livePlans = (files: PrFile[]): string[] =>
  files
    .filter(
      ({ filename, status }) => PLAN.test(filename) && status !== 'removed'
    )
    .map(({ filename }) => filename);

const addLabel = (gh: Gh, repo: string, pr: string): string =>
  gh([
    'api',
    '-X',
    'POST',
    `repos/${repo}/issues/${pr}/labels`,
    '-f',
    `labels[]=${LABEL}`,
  ]);

const readView = (gh: Gh, pr: string): View =>
  JSON.parse(
    gh(['pr', 'view', pr, '--json', 'headRefOid,isCrossRepository,labels'])
  );

// Why the PR needs no label check, or undefined when it does.
const skipReason = (view: View): string | undefined => {
  if (view.isCrossRepository) {
    return 'the PR is from a fork';
  }

  return view.labels.some(({ name }) => name === LABEL)
    ? 'the PR already has the label'
    : undefined;
};

// The backticked paths in the first column of a plan's Files that change table. A build strikes
// through a row whose file it did not change (`~~`), and that row names no path.
export const tablePaths = (plan: string): string[] =>
  tableRows(plan)
    .filter(([first]) => !first.trim().startsWith('~~'))
    .flatMap(([first]) =>
      Array.from(first.matchAll(/`([^`]+)`/g), ([, path]) => path)
    );

// The first path in the plan's table that needs a local session.
const handBackPath = (plan: string, fonts: string[]): string | undefined =>
  tablePaths(plan).find(path => isHandBack(path) || isDesignInput(path, fonts));

type Attempt = <T>(what: string, action: () => T) => T | undefined;

// The font files that a plan can name. A PR that changes no plan needs none, so a missing
// app/layout.tsx does not fail it.
const fontsFor = (
  plans: string[],
  readLayout: () => string,
  attempt: Attempt
): string[] =>
  plans.length === 0
    ? []
    : (attempt('reading app/layout.tsx', () => fontPaths(readLayout())) ?? []);

// Where the first changed plan names a path that needs a local session. `read` gives the plan text.
const namedInPlans = (
  plans: string[],
  fonts: string[],
  read: (filename: string) => string | undefined
): string | undefined => {
  for (const filename of plans) {
    const named = handBackPath(read(filename) ?? '', fonts);

    if (named !== undefined) {
      return `${named} is in the Files that change of ${filename}`;
    }
  }

  return undefined;
};

// Whether the PR number and the repository are valid. It logs the usage when they are not.
const usageOk = (pr: string | undefined, repo: string): boolean => {
  if (NUMBER.test(pr ?? '') && REPO.test(repo)) {
    return true;
  }

  console.error(
    'Usage: hand-back <PR number>, with GH_REPO=<owner>/<repo> set'
  );

  return false;
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  readLayout: () => string
): number => {
  const [pr] = args;
  const repo = env.GH_REPO ?? '';

  if (!usageOk(pr, repo)) {
    return 1;
  }

  let failed = false;
  const attempt = <T,>(what: string, action: () => T): T | undefined => {
    try {
      return action();
    } catch (error) {
      failed = true;
      console.error(`Hand back: ${what} failed: ${(error as Error).message}`);

      return undefined;
    }
  };
  const label = (found: string): number => {
    console.log(`Hand back: ${found}.`);
    attempt('adding the label', () => addLabel(gh, repo, pr));

    return failed ? 1 : 0;
  };
  const view = attempt('reading the PR', () => readView(gh, pr));

  if (view === undefined) {
    return 1;
  }

  const skip = skipReason(view);

  if (skip !== undefined) {
    console.log(`Hand back: ${skip}.`);

    return 0;
  }

  const files = attempt('listing the changed files', () =>
    ghList<PrFile>(gh, `repos/${repo}/pulls/${pr}/files`)
  );

  if (files === undefined) {
    return 1;
  }

  const inDiff = inDiffPath(files);

  if (inDiff !== undefined) {
    return label(`${inDiff} is in the diff`);
  }

  const plans = livePlans(files);
  const found = namedInPlans(
    plans,
    fontsFor(plans, readLayout, attempt),
    filename =>
      attempt(`fetching ${filename}`, () =>
        fetchPlan(gh, repo, filename, view.headRefOid)
      )
  );

  if (found !== undefined) {
    return label(found);
  }

  console.log('Hand back: no hand-back path.');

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
    () => readFileSync('app/layout.tsx', 'utf8')
  );
}
