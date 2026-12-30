import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';

// The single home of the word budgets. To change one, edit it here in a PR.
// A word is a whitespace-separated token with a letter or digit in it.
// A plan entry skips the plan's `## Deviations` section, which the build adds lines to.
// The entries are in path order. The first match wins, so a folder's wildcard entry comes last in its folder.
const BUDGETS: { limit: number; pattern: RegExp; plan?: true }[] = [
  { limit: 310, pattern: /^\.claude\/rules\/topics\/code\.md$/ },
  { limit: 240, pattern: /^\.claude\/rules\/topics\/data\.md$/ },
  { limit: 280, pattern: /^\.claude\/rules\/topics\/git\.md$/ },
  { limit: 610, pattern: /^\.claude\/rules\/topics\/plans\.md$/ },
  { limit: 620, pattern: /^\.claude\/rules\/topics\/pull-requests\.md$/ },
  { limit: 950, pattern: /^\.claude\/rules\/topics\/scope\.md$/ },
  { limit: 350, pattern: /^\.claude\/rules\/topics\/security\.md$/ },
  { limit: 660, pattern: /^\.claude\/rules\/topics\/tests\.md$/ },
  { limit: 550, pattern: /^\.claude\/rules\/topics\/writing\.md$/ },
  { limit: 300, pattern: /^\.claude\/rules\/topics\/[^/]+\.md$/ },
  { limit: 1160, pattern: /^\.claude\/skills\/refine\/SKILL\.md$/ },
  { limit: 1350, pattern: /^\.claude\/skills\/refine\/filing\.md$/ },
  { limit: 960, pattern: /^\.claude\/skills\/refine\/slice-intent\.md$/ },
  {
    limit: 740,
    pattern: /^\.claude\/skills\/(.+\/)?(?!NOTICE\.md$)[^/]+\.md$/,
  },
  { limit: 390, pattern: /^\.github\/agent\/build\.md$/ },
  { limit: 450, pattern: /^\.github\/agent\/fix-review\.md$/ },
  { limit: 616, pattern: /^\.github\/agent\/refresh\.md$/ },
  { limit: 430, pattern: /^\.github\/agent\/review-code\.md$/ },
  { limit: 450, pattern: /^\.github\/agent\/resolve-conflict\.md$/ },
  { limit: 630, pattern: /^\.github\/agent\/review\.md$/ },
  { limit: 330, pattern: /^\.github\/agent\/[^/]+\.md$/ },
  { limit: 390, pattern: /^AGENTS\.md$/ },
  { limit: 60, pattern: /^CLAUDE\.md$/ },
  { limit: 300, pattern: /^README\.md$/ },
  { limit: 1890, pattern: /^design\/CANVAS\.md$/ },
  { limit: 600, pattern: /^design\/COMPONENTS\.md$/ },
  { limit: 1260, pattern: /^design\/DESIGN\.md$/ },
  { limit: 3622, pattern: /^design\/topics\/components\.md$/ },
  { limit: 750, pattern: /^design\/topics\/feedback\.md$/ },
  { limit: 800, pattern: /^design\/topics\/foundations\.md$/ },
  { limit: 350, pattern: /^design\/topics\/layout\.md$/ },
  { limit: 550, pattern: /^design\/topics\/map\.md$/ },
  { limit: 1020, pattern: /^design\/topics\/tokens\.md$/ },
  { limit: 200, pattern: /^docs\/README\.md$/ },
  { limit: 650, pattern: /^docs\/architecture-target\.md$/ },
  { limit: 716, pattern: /^docs\/architecture\.md$/ },
  { limit: 510, pattern: /^docs\/building\.md$/ },
  { limit: 309, pattern: /^docs\/dependencies\.md$/ },
  { limit: 1200, pattern: /^docs\/glossary\.md$/ },
  { limit: 1280, pattern: /^docs\/how-we-work\.md$/ },
  { limit: 1340, pattern: /^docs\/infrastructure\.md$/ },
  { limit: 140, pattern: /^docs\/patterns\/[^/]+\.md$/ },
  { limit: 900, pattern: /^docs\/repo-settings\.md$/ },
  { limit: 250, pattern: /^plans\/TEMPLATE\.md$/ },
  {
    limit: 1500,
    pattern: /^plans\/(?:(?:bugs|chores)\/)?[^/]+\.md$/,
    plan: true,
  },
];

const trackedFiles = (root: string): string[] =>
  execFileSync(
    // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    {
      cwd: root,
      encoding: 'utf8',
    }
  )
    .split('\0')
    .filter(path => budgetFor(path) !== undefined);

// Blocks that `next dev` writes into AGENTS.md between BEGIN:nextjs-… and END:nextjs-… markers.
// Next.js owns their text and rewrites it, so they don't count towards a budget.
const MANAGED_BLOCK = /<!-- BEGIN:(nextjs-[\w-]+) -->[\s\S]*?<!-- END:\1 -->/g;

export const countWords = (text: string): number =>
  text
    .replace(MANAGED_BLOCK, '')
    .split(/\s+/)
    .filter(token => /[\p{L}\p{N}]/u.test(token)).length;

const entryFor = (path: string) =>
  BUDGETS.find(({ pattern }) => pattern.test(path));

export const budgetFor = (path: string): number | undefined =>
  entryFor(path)?.limit;

// The section has its own room: it ends at the next `## ` heading.
const withoutDeviations = (text: string): string => {
  let skipping = false;

  return text
    .split('\n')
    .filter(line => {
      if (line.startsWith('## ')) {
        skipping = /^## Deviations\s*$/.test(line);
      }

      return !skipping;
    })
    .join('\n');
};

export const checkFiles = (root: string, paths: string[]): string[] =>
  paths.flatMap(path => {
    const entry = entryFor(path);

    // A symlink has the text of its target, which has its own budget.
    if (
      entry === undefined ||
      !existsSync(`${root}/${path}`) ||
      lstatSync(`${root}/${path}`).isSymbolicLink()
    ) {
      return [];
    }

    const text = readFileSync(`${root}/${path}`, 'utf8');
    const count = countWords(entry.plan ? withoutDeviations(text) : text);

    return count > entry.limit
      ? [`${path}: ${count} words, budget ${entry.limit}`]
      : [];
  });

const hookPath = (root: string, stdin: string): string | undefined => {
  let filePath: unknown;

  try {
    filePath = JSON.parse(stdin)?.tool_input?.file_path;
  } catch {
    return undefined;
  }

  if (typeof filePath !== 'string') {
    return undefined;
  }

  const path = isAbsolute(filePath) ? relative(root, filePath) : filePath;

  return path.startsWith('..') ? undefined : path.split(sep).join('/');
};

export const run = (root: string, args: string[], stdin: string): number => {
  const hook = args.includes('--hook');
  const named = args.length > 0 ? args : trackedFiles(root);
  const paths = hook
    ? [hookPath(root, stdin)].filter(path => path !== undefined)
    : named;
  const errors = checkFiles(root, paths);

  errors.forEach(error => console.error(error));

  if (errors.length === 0) {
    return 0;
  }

  return hook ? 2 : 1;
};

/* v8 ignore next 6 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const args = process.argv.slice(2);

  process.exitCode = run(
    process.cwd(),
    args,
    args.includes('--hook') ? readFileSync(0, 'utf8') : ''
  );
}
