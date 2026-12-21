import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { states } from '@ks/e2e/design-states';
import { parseConfig } from '@ks/lib/design/check.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

/** The repo root: Playwright runs from it. */
export const root = process.cwd();

/** The screens of `design/screens.json`, checked against the Accounts, snapshots and states. */
export const config = parseConfig(
  JSON.parse(readFileSync(join(root, 'design/screens.json'), 'utf8')),
  {
    accounts: FIXTURES.map(({ email }) => email),
    snapshots: readdirSync(join(root, 'design/source'))
      .filter(file => file.endsWith('.html'))
      .map(file => file.slice(0, -'.html'.length)),
    states: Object.keys(states),
  }
);
