// Mutation testing: `npm run mutate`. A full run mutates each file that `npm test` covers.
//
// To narrow a run, set KINSCAPE_MUTATE to one glob or a comma-separated list:
//   KINSCAPE_MUTATE='lib/domain/**' npm run mutate
// The run keeps each coverage `exclude` glob. A comma inside braces also splits, so write
// 'lib/**/*.ts,lib/**/*.tsx', not 'lib/**/*.{ts,tsx}'.
//
// `npm run mutate -- --mutate <globs>` replaces the whole list, so the exclude globs no longer apply.
import { execFileSync } from 'node:child_process';

import vitestConfig from '#ks/vitest.config.mts';

const { exclude, include } = vitestConfig.test.coverage;

// Stryker copies the repo to .stryker-tmp/ and reads no .gitignore. A git-ignored path holds no
// test input, and some (.env.local, an editor folder, .claude/worktrees/) must not be copied.
const gitIgnored = execFileSync(
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- a developer runs this by hand, with their own PATH
  'git',
  ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory'],
  { encoding: 'utf8' }
)
  .split('\n')
  .filter(path => path !== '')
  .map(path => `/${path}`);

const narrowed = (process.env.KINSCAPE_MUTATE ?? '')
  .split(',')
  .map(glob => glob.trim())
  .filter(glob => glob !== '');

const config = {
  ignorePatterns: gitIgnored,
  mutate: [
    ...(narrowed.length > 0 ? narrowed : include),
    ...exclude.map(glob => `!${glob}`),
  ],
  testRunner: 'vitest',
};

export default config;
