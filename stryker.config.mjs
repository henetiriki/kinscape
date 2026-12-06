// Mutation testing: `npm run mutate`. A full run mutates each file that `npm test` covers.
//
// To narrow a run, set KINSCAPE_MUTATE to one glob or a comma-separated list:
//   KINSCAPE_MUTATE='lib/domain/**' npm run mutate
// The run keeps each coverage `exclude` glob, and mutates only the file types of the coverage
// `include`. A comma inside braces also splits, so write 'lib/**/*.ts,lib/**/*.tsx', not
// 'lib/**/*.{ts,tsx}'.
//
// `npm run mutate -- --mutate <globs>` replaces the whole list, so the exclude globs no longer apply.
import { execFileSync } from 'node:child_process';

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

const gitFileText = JSON.stringify(gitFile).replaceAll(' ', '\\u0020');

const config = {
  // Stryker splits the command at each space and runs it with no shell, so the JavaScript has no
  // space, and the text writes each space as \u0020.
  buildCommand: `node -e require('node:fs').writeFileSync('.git',${gitFileText})`,
  ignorePatterns: gitIgnored,
  mutate: [
    ...(narrowed.length > 0 ? narrowed : include),
    ...exclude.map(glob => `!${glob}`),
    // Not `!(*.@(ts|…))`: the minimatch of Stryker matches each file with that nested form.
    `!**/!(${typeGlobs})`,
  ],
  testRunner: 'vitest',
};

export default config;
