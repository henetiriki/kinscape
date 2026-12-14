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

import { SERVER_ONLY } from '@ks/scripts/safety.mts';

// Stryker loads the config in Node. In a jsdom test, Vite rewrites the `new URL('.', import.meta.url)`
// of vitest.config.mts, so the test loads both configs in a Node child.
const LOAD = `
const stryker = (await import('${pathToFileURL(resolve('stryker.config.mjs')).href}')).default;
const { coverage } = (await import('${pathToFileURL(resolve('vitest.config.mts')).href}')).default.test;
console.log(JSON.stringify({ ...stryker, exclude: coverage.exclude, gitDir: process.env.GIT_DIR, include: coverage.include }));
`;

const TYPES = '!**/!(*.ts|*.tsx|*.js|*.mjs|*.mts)';

const git = (cwd: string, ...args: string[]): string =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- git comes from the PATH of the developer or the CI runner, as in scripts/__tests__/tracked.ts
  execFileSync('git', args, { cwd, encoding: 'utf8' });

type Variables = {
  KINSCAPE_MUTATE?: string;
  KINSCAPE_MUTATE_FLOOR?: string;
};

const load = (
  variables: Variables,
  cwd = process.cwd()
): {
  buildCommand: string;
  exclude: string[];
  gitDir?: string;
  ignorePatterns: string[];
  include: string[];
  mutate: string[];
  mutator: { excludedMutations: string[] };
  thresholds: { break: number };
} => {
  const env: NodeJS.ProcessEnv = { ...process.env, ...variables };

  for (const name of ['KINSCAPE_MUTATE', 'KINSCAPE_MUTATE_FLOOR'] as const) {
    if (variables[name] === undefined) {
      delete env[name];
    }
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
      const { exclude, include, mutate } = load({ KINSCAPE_MUTATE: value });

      expect(mutate).toEqual([
        ...include,
        ...exclude.map(glob => `!${glob}`),
        ...SERVER_ONLY.map(path => `!${path}`),
        TYPES,
      ]);
    }
  );

  it.each([
    ['unset', undefined],
    ['set', 'app/components/**'],
  ])(
    'excludes the ArrowFunction mutator when KINSCAPE_MUTATE is %s',
    (_, value) => {
      expect(
        load({ KINSCAPE_MUTATE: value }).mutator.excludedMutations
      ).toEqual(['ArrowFunction']);
    }
  );

  // C1472
  it.each([
    ['unset', undefined, 95],
    ['empty', '', 95],
    ['0', '0', 0],
    ['100', '100', 100],
    ['a decimal', '97.5', 97.5],
  ])(
    'sets thresholds.break when KINSCAPE_MUTATE_FLOOR is %s',
    (_, value, expected) => {
      expect(load({ KINSCAPE_MUTATE_FLOOR: value }).thresholds.break).toBe(
        expected
      );
    }
  );

  it.each(['abc', '101', '-1', '5%'])(
    'fails the load, and names KINSCAPE_MUTATE_FLOOR, when it is %s',
    value => {
      expect(() => load({ KINSCAPE_MUTATE_FLOOR: value })).toThrow(
        /KINSCAPE_MUTATE_FLOOR/
      );
    }
  );

  it('mutates only the globs of KINSCAPE_MUTATE, without the coverage exclude, and only the include file types', () => {
    const { exclude, mutate } = load({
      KINSCAPE_MUTATE: 'lib/domain/**, server/env.mts',
    });

    expect(mutate).toEqual([
      'lib/domain/**',
      'server/env.mts',
      ...exclude.map(glob => `!${glob}`),
      ...SERVER_ONLY.map(path => `!${path}`),
      TYPES,
    ]);
  });

  describe('in a git repo', () => {
    let repo: string;

    let sandbox: string;

    beforeEach(() => {
      // The space checks that the build command keeps a space of the path.
      repo = realpathSync(mkdtempSync(join(tmpdir(), 'stryker config-')));
      sandbox = realpathSync(mkdtempSync(join(tmpdir(), 'stryker-sandbox-')));
      git(repo, 'init', '--quiet');
    });

    afterEach(() => {
      rmSync(repo, { force: true, recursive: true });
      rmSync(sandbox, { force: true, recursive: true });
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

      expect(load({}, repo).ignorePatterns).toEqual([
        '/.env.local',
        '/.idea/',
        '/café/',
        '/w\\[1\\]/',
      ]);
    });

    it('points git in the Stryker sandbox at the repo, and sets no GIT_DIR for a test that makes its own repo', () => {
      writeFileSync(join(repo, 'kept.ts'), '');
      git(repo, 'add', 'kept.ts');

      const { buildCommand, gitDir } = load({}, repo);
      // Stryker splits the command at each space and runs it with no shell.
      const [command, ...args] = buildCommand.split(' ');

      expect(command).toBe('node');
      execFileSync(process.execPath, args, { cwd: sandbox });
      expect(git(sandbox, 'ls-files')).toBe('kept.ts\n');
      expect(gitDir).toBeUndefined();
    });
  });
});
