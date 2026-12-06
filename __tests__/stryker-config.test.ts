import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Stryker loads the config in Node. In a jsdom test, Vite rewrites the `new URL('.', import.meta.url)`
// of vitest.config.mts, so the test loads both configs in a Node child.
const LOAD = `
const stryker = (await import('${pathToFileURL(resolve('stryker.config.mjs')).href}')).default;
const { coverage } = (await import('${pathToFileURL(resolve('vitest.config.mts')).href}')).default.test;
console.log(JSON.stringify({ ...stryker, exclude: coverage.exclude, gitDir: process.env.GIT_DIR, include: coverage.include }));
`;

const TYPES = '!**/!(*.ts|*.tsx|*.js|*.mjs|*.mts)';

const load = (
  value: string | undefined,
  cwd = process.cwd()
): {
  exclude: string[];
  gitDir: string;
  ignorePatterns: string[];
  include: string[];
  mutate: string[];
} => {
  const env = { ...process.env, KINSCAPE_MUTATE: value };

  if (value === undefined) {
    delete env.KINSCAPE_MUTATE;
  }

  return JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', LOAD], {
      cwd,
      encoding: 'utf8',
      env,
    })
  );
};

describe('stryker.config.mjs', () => {
  it.each([
    ['unset', undefined],
    ['empty', ''],
  ])(
    'mutates the coverage include, without the coverage exclude, when KINSCAPE_MUTATE is %s',
    (_, value) => {
      const { exclude, include, mutate } = load(value);

      expect(mutate).toEqual([
        ...include,
        ...exclude.map(glob => `!${glob}`),
        TYPES,
      ]);
    }
  );

  it('mutates only the globs of KINSCAPE_MUTATE, without the coverage exclude, and only the include file types', () => {
    const { exclude, mutate } = load('lib/domain/**, server/env.mts');

    expect(mutate).toEqual([
      'lib/domain/**',
      'server/env.mts',
      ...exclude.map(glob => `!${glob}`),
      TYPES,
    ]);
  });

  describe('in a git repo', () => {
    let repo: string;

    beforeEach(() => {
      repo = realpathSync(mkdtempSync(join(tmpdir(), 'stryker-config-')));
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- git comes from the PATH of the developer or the CI runner, as in scripts/__tests__/tracked.ts
      execFileSync('git', ['init', '--quiet'], { cwd: repo });
    });

    afterEach(() => {
      rmSync(repo, { force: true, recursive: true });
    });

    it('copies no git-ignored path to the Stryker sandbox, and makes each glob character literal', () => {
      writeFileSync(
        join(repo, '.gitignore'),
        '.env.local\n.idea/\ncafé/\nw\\[1\\]/\n'
      );
      writeFileSync(join(repo, '.env.local'), '');
      writeFileSync(join(repo, 'kept.ts'), '');

      for (const dir of ['.idea', 'café', 'w[1]']) {
        mkdirSync(join(repo, dir));
        writeFileSync(join(repo, dir, 'x'), '');
      }

      expect(load(undefined, repo).ignorePatterns).toEqual([
        '/.env.local',
        '/.idea/',
        '/café/',
        '/w\\[1\\]/',
      ]);
    });

    it('points git in the Stryker sandbox at the git dir of the repo', () => {
      expect(load(undefined, repo).gitDir).toBe(join(repo, '.git'));
    });
  });
});
