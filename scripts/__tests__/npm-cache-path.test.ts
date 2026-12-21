import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { readWorkflow, WORKFLOWS } from '@ks/scripts/__tests__/workflow-file';

// setup-node caches the directory `npm config get cache` prints, and the cache version is a hash of
// that path. The Playwright container's home differs from the runner's, so by default a lockfile gets
// two ~190 MB entries. One literal path on both sides gives one.
// eslint-disable-next-line sonarjs/publicly-writable-directories -- the workflows set this cache path
const PATH = '/tmp/npm-cache';

describe('the npm cache path', () => {
  const files = readdirSync(WORKFLOWS).filter(
    file =>
      file.endsWith('.yml') &&
      (readWorkflow(file).includes('cache: npm') ||
        readWorkflow(file).includes('setup-workspace@'))
  );

  it('is set by the workflows that cache npm', () => {
    expect(files).toContain('ci.yml');
  });

  it.each(files)(
    `is ${PATH}, set once in the workflow-level env of %s`,
    file => {
      const text = readWorkflow(file);

      expect(
        text
          .match(/^env:\n((?: {2}.*\n)+)/m)?.[1]
          .match(/^ {2}npm_config_cache: (.+)$/m)?.[1],
        `${file} needs "env:\\n  npm_config_cache: ${PATH}" at workflow level, so host and container jobs share one cache entry`
      ).toBe(PATH);
      expect(
        text.match(/npm_config_cache/g),
        `${file} sets npm_config_cache more than once`
      ).toHaveLength(1);
    }
  );
});
