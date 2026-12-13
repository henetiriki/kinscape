import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

import type { RunJob } from '@ks/scripts/__tests__/types';

export const runJob = (): RunJob =>
  (
    parse(readFileSync('.github/workflows/claude-run.yml', 'utf8')) as {
      jobs: { run: RunJob };
    }
  ).jobs.run;
