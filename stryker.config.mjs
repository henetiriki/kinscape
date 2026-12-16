// Mutation testing: `npm run mutate`. A full run mutates each file that `npm test` covers, except
// the SERVER_ONLY entry points and the ArrowFunction mutants. Two causes make the dry run fail:
// - ArrowFunction rewrites `export const SheetPanel = (…) => …` to a union with `() => undefined`.
//   `Pick<ComponentProps<typeof SheetPanel>, 'children'>` then gives `Sheet` a `children` prop with
//   no declarations, and scripts/design-system.mts throws on it.
// - Stryker puts its prelude before `import 'server-only'`, so scripts/__tests__/boundary.test.ts
//   reports a break for each SERVER_ONLY entry point.
//
// To narrow a run, set KINSCAPE_MUTATE to one glob or a comma-separated list:
//   KINSCAPE_MUTATE='lib/domain/**' npm run mutate
// The run keeps each coverage `exclude` glob, and mutates only the file types of the coverage
// `include`. A comma inside braces also splits, so write 'lib/**/*.ts,lib/**/*.tsx', not
// 'lib/**/*.{ts,tsx}'.
//
// A run with a score under 95% exits with code 1. To change the limit, set KINSCAPE_MUTATE_FLOOR
// to a number from 0 to 100: KINSCAPE_MUTATE_FLOOR=0 never fails a narrowed local run.
//
// `npm run mutate -- --mutate <globs>` replaces the whole list, so the exclude globs no longer apply.
import { execFileSync } from 'node:child_process';

import { SERVER_ONLY } from '#ks/scripts/safety.mts';
import vitestConfig from '#ks/vitest.config.mts';

const { exclude, include } = vitestConfig.test.coverage;

const git = args =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- git comes from the PATH of the developer or the CI runner, as in scripts/__tests__/tracked.ts
  execFileSync('git', args, { encoding: 'utf8' });

// Stryker runs the tests in a copy of the repo with no .git, so a test that runs `git ls-files`
// finds no file there. The build command writes a .git file into the copy, so git in the copy
// reads the index of the repo. GIT_DIR would do the same, but a test that makes its own git repo
// would then write to the repo. With GIT_OPTIONAL_LOCKS=0, a `git status` in a test does not
// write that index.
const gitFile = `gitdir: ${git(['rev-parse', '--absolute-git-dir']).trim()}\n`;

process.env.GIT_OPTIONAL_LOCKS = '0';

// Stryker copies the repo to .stryker-tmp/ and reads no .gitignore. A git-ignored path holds no
// test input, and Stryker must not copy some of them (.env.local, an editor folder,
// .claude/worktrees/). A backslash makes each glob character of a path literal.
const gitIgnored = git([
  'ls-files',
  '-z',
  '--others',
  '--ignored',
  '--exclude-standard',
  '--directory',
])
  .split('\0')
  .filter(path => path !== '')
  .map(path => `/${path.replaceAll(/[\\*?[\]{}()!+@]/g, '\\$&')}`);

// The file types of the coverage include, as in '{app,…}/**/*.{ts,tsx,js,mjs,mts}'. A narrowed
// glob such as 'server/db/**' also selects .sql files, which Stryker cannot parse.
const typeGlobs = include
  .flatMap(glob => /\*\.\{([^}]+)\}$/.exec(glob)?.[1].split(',') ?? [])
  .map(type => `*.${type}`)
  .join('|');

const narrowed = (process.env.KINSCAPE_MUTATE ?? '')
  .split(',')
  .map(glob => glob.trim())
  .filter(glob => glob !== '');

// A score under this percentage fails the run: Stryker exits with code 1. mutation.yml sets
// KINSCAPE_MUTATE_FLOOR from its `floor` input, and an empty value gives the default.
const DEFAULT_FLOOR = 95;

const floorText = (process.env.KINSCAPE_MUTATE_FLOOR ?? '').trim();
const floor = floorText === '' ? DEFAULT_FLOOR : Number(floorText);

if (!Number.isFinite(floor) || floor < 0 || floor > 100) {
  throw new Error(
    `KINSCAPE_MUTATE_FLOOR must be a number from 0 to 100, not "${floorText}"`
  );
}

const gitFileText = JSON.stringify(gitFile).replaceAll(' ', '\\u0020');

const config = {
  // Stryker splits the command at each space and runs it with no shell, so the JavaScript has no
  // space, and the text writes each space as \u0020.
  buildCommand: `node -e require('node:fs').writeFileSync('.git',${gitFileText})`,
  ignorePatterns: gitIgnored,
  mutate: [
    ...(narrowed.length > 0 ? narrowed : include),
    ...exclude.map(glob => `!${glob}`),
    ...SERVER_ONLY.map(path => `!${path}`),
    // Not `!(*.@(ts|…))`: the minimatch of Stryker matches each file with that nested form.
    `!**/!(${typeGlobs})`,
  ],
  mutator: { excludedMutations: ['ArrowFunction'] },
  testRunner: 'vitest',
  thresholds: { break: floor },
};

export default config;
