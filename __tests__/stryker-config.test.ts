import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Stryker loads the config in Node. In a jsdom test, Vite rewrites the `new URL('.', import.meta.url)`
// of vitest.config.mts, so the test loads both configs in a Node child.
const LOAD = `
const stryker = (await import('./stryker.config.mjs')).default;
const { coverage } = (await import('./vitest.config.mts')).default.test;
console.log(JSON.stringify({ ...stryker, exclude: coverage.exclude, include: coverage.include }));
`;

const load = (
  value: string | undefined
): {
  exclude: string[];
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

      expect(mutate).toEqual([...include, ...exclude.map(glob => `!${glob}`)]);
    }
  );

  it('copies no git-ignored path to the Stryker sandbox', () => {
    expect(load(undefined).ignorePatterns).toContain('/node_modules/');
  });

  it('mutates only the globs of KINSCAPE_MUTATE, without the coverage exclude', () => {
    const { exclude, mutate } = load('lib/domain/**, server/env.mts');

    expect(mutate).toEqual([
      'lib/domain/**',
      'server/env.mts',
      ...exclude.map(glob => `!${glob}`),
    ]);
  });
});
