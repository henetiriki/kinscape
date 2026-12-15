import { readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { z } from 'zod';

import { trackedFiles } from '@ks/scripts/__tests__/tracked';

// B1523: a scope that passes its limit must fail its job and still write the summary and the upload.
// Stryker has no "partial report", so the workflow keeps a step limit under the job limit. The job
// then ends after its last step, not by a cancel that skips the steps.

const step = z.object({
  env: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  if: z.string().optional(),
  name: z.string(),
  run: z.string().optional(),
  'timeout-minutes': z.number().optional(),
  uses: z.string().optional(),
});

const workflow = z.object({
  jobs: z.object({
    mutate: z.object({
      steps: z.array(step),
      strategy: z.object({
        matrix: z.object({
          include: z.array(z.object({ name: z.string(), scope: z.string() })),
        }),
      }),
      'timeout-minutes': z.number(),
    }),
  }),
});

const { mutate } = workflow.parse(
  parse(readFileSync('.github/workflows/mutation.yml', 'utf8'))
).jobs;
const rows = mutate.strategy.matrix.include;

// KINSCAPE_MUTATE splits at each comma, so a scope is a comma-separated list of globs.
const globs = (scope: string) => scope.split(',').map(glob => glob.trim());

describe('the lib/domain rows of mutation.yml', () => {
  const domainRows = rows.filter(({ scope }) => scope.includes('lib/domain/'));

  it('put each tracked file of lib/domain in exactly one row', () => {
    const wrong = trackedFiles()
      .filter(file => file.startsWith('lib/domain/'))
      .map(file => ({
        file,
        rows: domainRows
          .filter(({ scope }) =>
            globs(scope).some(glob => matchesGlob(file, glob))
          )
          .map(({ name }) => name),
      }))
      .filter(({ rows: found }) => found.length !== 1);

    expect(domainRows.length).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });

  it('give each row its own artifact name', () => {
    const names = rows.map(({ name }) => name);

    expect(new Set(names).size).toBe(names.length);
  });
});

describe('the step limit of mutation.yml', () => {
  const stryker = mutate.steps.find(({ run }) =>
    run?.includes('npm run mutate')
  );
  const summary = mutate.steps.find(({ run }) =>
    run?.includes('mutation-summary')
  );
  const upload = mutate.steps.find(({ uses }) =>
    uses?.startsWith('actions/upload-artifact@')
  );

  it('stops the Stryker step before the job, so the later steps have time', () => {
    expect(stryker?.['timeout-minutes']).toBeLessThan(
      mutate['timeout-minutes']
    );
  });

  it('gives the summary step the limit of the Stryker step', () => {
    const limit = stryker?.['timeout-minutes'];

    expect(limit).toBeTypeOf('number');
    expect(summary?.env?.MUTATION_TIMEOUT_MINUTES).toBe(limit);
  });

  it.each([
    ['the summary', summary],
    ['the upload', upload],
  ])('runs %s after a failed or timed-out Stryker step', (_, found) => {
    expect(found?.if).toBe('${{ !cancelled() }}');
  });
});
