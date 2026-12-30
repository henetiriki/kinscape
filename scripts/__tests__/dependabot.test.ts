import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const { updates } = parse(
  readFileSync(join(process.cwd(), '.github/dependabot.yml'), 'utf8')
) as {
  updates: {
    [key: string]: unknown;
    directory?: string;
    'package-ecosystem': string;
  }[];
};

describe('dependabot.yml', () => {
  // The reason is in the comment above `updates` in .github/dependabot.yml.
  it('sets the PR limit on each entry outside the group only', () => {
    for (const update of updates) {
      const limit = update['multi-ecosystem-group'] ? undefined : 10;

      expect(
        update['open-pull-requests-limit'],
        `${update['package-ecosystem']} ${update.directory ?? update.directories}`
      ).toBe(limit);
    }
  });
});
