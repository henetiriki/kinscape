import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import type { Job, Step } from '@ks/scripts/__tests__/types';

import { runs } from '@ks/scripts/__tests__/steps';

// NFR-01
type Sharded = {
  strategy?: { 'fail-fast'?: boolean; matrix?: Record<string, unknown[]> };
} & Job;

const { jobs }: { jobs: Record<string, Sharded> } = parse(
  readFileSync(join(process.cwd(), '.github/workflows/ci.yml'), 'utf8')
);

const DESIGN_CHECK =
  'DESIGN_SHARD=$((JOB_INDEX + 1))/$JOB_TOTAL npm run design:check';
const SHARD = '--shard=$((JOB_INDEX + 1))/$JOB_TOTAL';
const THRESHOLDS = ['branches', 'functions', 'lines', 'statements'].map(
  key => `--coverage.thresholds.${key}=0`
);

const run = (job: string, command: string): Step | undefined =>
  jobs[job]?.steps?.find(runs(command));

const shards = (job: string) =>
  Object.values(jobs[job]?.strategy?.matrix ?? {})[0]?.length;

describe('the e2e jobs of ci.yml', () => {
  it('runs 5 shards of chromium and fixture, and keeps the others running when one fails', () => {
    expect(jobs['e2e-shard']?.strategy?.['fail-fast']).toBe(false);
    expect(shards('e2e-shard')).toBe(5);

    const step = run('e2e-shard', 'npm run e2e');

    expect(step?.run).toBe(
      `npm run e2e -- --project=chromium --project=fixture ${SHARD}`
    );
    expect(step?.env).toMatchObject({
      JOB_INDEX: '${{ strategy.job-index }}',
      JOB_TOTAL: '${{ strategy.job-total }}',
    });
  });

  it('sets one shard weight for each e2e shard', () => {
    const weights = String(
      run('e2e-shard', 'npm run e2e')?.env?.PWTEST_SHARD_WEIGHTS
    ).split(':');

    expect(weights).toHaveLength(shards('e2e-shard') ?? 0);
    expect(weights.every(weight => /^\d+$/.test(weight))).toBe(true);
  });

  it('runs the perf tests alone, after setup, on one worker', () => {
    expect(run('e2e-perf', 'npm run e2e')?.run).toBe(
      'npm run e2e -- --project=setup --project=perf --no-deps --workers=1'
    );
    expect(jobs['e2e-perf']).not.toHaveProperty('strategy');
  });

  it('keeps the check e2e as a gate that fails unless both jobs succeed', () => {
    const gate = jobs.e2e;

    expect(gate?.needs).toEqual(['e2e-shard', 'e2e-perf']);
    expect(gate?.permissions).toEqual({});
    expect(gate?.if).toBe(jobs.coverage?.if);
    expect(JSON.stringify(gate?.steps)).toContain('needs.e2e-shard.result');
    expect(JSON.stringify(gate?.steps)).toContain('needs.e2e-perf.result');
    expect(
      gate?.steps?.some(step => step.uses?.startsWith('actions/checkout'))
    ).toBe(false);
  });
});

describe('the design jobs of ci.yml', () => {
  it('runs 4 shards that each set DESIGN_SHARD, and keeps the others running when one fails', () => {
    expect(jobs['design-shard']?.strategy?.['fail-fast']).toBe(false);
    expect(shards('design-shard')).toBe(4);

    const step = run('design-shard', 'npm run design:check');

    expect(step?.run).toBe(DESIGN_CHECK);
    expect(step?.env).toMatchObject({
      JOB_INDEX: '${{ strategy.job-index }}',
      JOB_TOTAL: '${{ strategy.job-total }}',
    });
  });

  it('checks the HTML snapshots on the last shard only, the shard with the fewest tests', () => {
    const step = jobs['design-shard']?.steps?.find(
      ({ name }) => name === 'Check that the HTML snapshots match the canvas'
    );

    expect(step?.if).toBe(
      `\${{ strategy.job-index == ${(shards('design-shard') ?? 0) - 1} }}`
    );
  });

  it('uploads each shard under its own name, so a rerun replaces it', () => {
    const upload = jobs['design-shard']?.steps?.find(
      ({ with: input }) => input?.path === 'test-results/design'
    );

    expect(upload?.if).toBe('${{ !cancelled() }}');
    expect(upload?.with?.name).toBe('design-part-${{ strategy.job-index }}');
    expect(upload?.with?.overwrite).toBe(true);
  });

  it('merges the shards in a gate that fails unless every shard succeeds', () => {
    const gate = jobs.design;
    const download = gate?.steps?.find(({ with: input }) =>
      String(input?.pattern).startsWith('design-part-')
    );

    expect(gate?.needs).toBe('design-shard');
    expect(gate?.permissions).toEqual({});
    expect(download?.with?.['merge-multiple']).toBe(true);
    expect(download?.with?.path).toBe('test-results/design');
    expect(JSON.stringify(gate?.steps)).toContain('needs.design-shard.result');
    expect(
      gate?.steps?.some(step => step.uses?.startsWith('actions/checkout'))
    ).toBe(false);
  });
});

describe('the test jobs of ci.yml', () => {
  it('runs 3 shards with no threshold, and keeps the blob report', () => {
    expect(jobs['test-shard']?.strategy?.['fail-fast']).toBe(false);
    expect(shards('test-shard')).toBe(3);

    const step = run('test-shard', 'npm test');

    expect(step?.run).toBe(
      `npm test -- ${SHARD} --reporter=default --reporter=blob ${THRESHOLDS.join(' ')}`
    );
    expect(step?.env).toMatchObject({
      JOB_INDEX: '${{ strategy.job-index }}',
      JOB_TOTAL: '${{ strategy.job-total }}',
    });

    const upload = jobs['test-shard']?.steps?.find(
      ({ with: input }) => input?.path === '.vitest/blob/'
    );

    expect(upload?.if).toBe('${{ !cancelled() }}');
    expect(upload?.with?.name).toBe('test-blob-${{ strategy.job-index }}');
    // A rerun of a failed shard must replace its report, or the test job merges the old one.
    expect(upload?.with?.overwrite).toBe(true);
  });

  it('runs the suite in 2 shuffled shards, with the run id as the seed', () => {
    const job = jobs['test-shuffle-shard'];
    const step = run('test-shuffle-shard', 'npm test');

    expect(step?.run).toBe(
      `npm test -- --coverage.enabled=false --sequence.shuffle.files --sequence.shuffle.tests --sequence.seed=$SEED ${SHARD}`
    );
    expect(step?.env).toEqual({
      JOB_INDEX: '${{ strategy.job-index }}',
      JOB_TOTAL: '${{ strategy.job-total }}',
      NO_COLOR: '1',
      SEED: '${{ github.run_id }}',
    });
    expect(job?.if).toBe(jobs.image?.if);
    expect(job?.strategy?.['fail-fast']).toBe(false);
    expect(shards('test-shuffle-shard')).toBe(2);
    expect(job).not.toHaveProperty('needs');
    expect(job).not.toHaveProperty('permissions');
    expect(JSON.stringify(job?.steps)).not.toContain('ci-postgres');
  });

  it('keeps the check test-shuffle as a gate that fails unless every shard succeeds', () => {
    const gate = jobs['test-shuffle'];

    expect(gate?.needs).toBe('test-shuffle-shard');
    expect(gate?.permissions).toEqual({});
    expect(gate?.if).toBe(jobs.coverage?.if);
    expect(JSON.stringify(gate?.steps)).toContain(
      'needs.test-shuffle-shard.result'
    );
    expect(
      gate?.steps?.some(step => step.uses?.startsWith('actions/checkout'))
    ).toBe(false);
  });

  it('merges the reports, so the 100% thresholds of vitest.config.mts apply to the whole', () => {
    const gate = jobs.test;

    expect(gate?.needs).toBe('test-shard');
    expect(gate?.if).toBe(jobs.coverage?.if);
    expect(run('test', 'npm test')?.run).toBe('npm test -- --merge-reports');
    expect(JSON.stringify(gate?.steps)).not.toContain('thresholds');
    expect(JSON.stringify(gate?.steps)).toContain('needs.test-shard.result');
  });

  it('sends the merged coverage report to the coverage job', () => {
    const upload = jobs.test?.steps?.find(
      ({ with: input }) => input?.name === 'coverage'
    );

    expect(upload?.with?.path).toBe('coverage/lcov.info');
    expect(upload?.with?.overwrite).toBe(true);
    expect(jobs.coverage?.needs).toBe('test');
  });
});
