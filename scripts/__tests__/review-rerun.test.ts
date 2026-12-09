import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

import { countJob, reviewJob } from '@ks/scripts/__tests__/review-workflow';
import { run } from '@ks/scripts/review-rerun.mts';

const ENV = { GH_REPO: 'owner/repo', GH_TOKEN: 'token' };
const SHA = 'a'.repeat(40);

type Job = { conclusion: null | string; id: number; name: string };
type Options = {
  jobs?: Job[];
  runs?: { id: number; status: string }[];
};

const green = (name: string, id: number): Job => ({
  conclusion: 'success',
  id,
  name,
});
const failed = (name: string, id: number): Job => ({
  conclusion: 'failure',
  id,
  name,
});

const fake = ({ jobs = [], runs = [] }: Options) => {
  const calls: string[][] = [];
  const gh: Gh = args => {
    calls.push(args);
    const path = args.find(arg => arg.startsWith('repos/')) ?? '';

    if (path.endsWith('/pulls/7')) {
      return JSON.stringify({ head: { sha: SHA } });
    }

    if (path.includes('/workflows/claude-code-review.yml/runs')) {
      return JSON.stringify({ workflow_runs: runs });
    }

    if (path.endsWith('/jobs')) {
      return JSON.stringify({ jobs });
    }

    return '';
  };

  return { calls, gh };
};

const DONE = [{ id: 55, status: 'completed' }];

describe('review-rerun run', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('re-runs the Review job when Run Claude passed', () => {
    const out = vi.fn();
    const { calls, gh } = fake({
      jobs: [green('Run Claude', 1), failed('Review', 2)],
      runs: DONE,
    });

    expect(run(['7'], ENV, gh, out)).toBe(0);
    expect(calls.at(-1)).toEqual([
      'api',
      '-X',
      'POST',
      'repos/owner/repo/actions/jobs/2/rerun',
    ]);
    expect(out).toHaveBeenCalledWith('Re-ran the Review job.');
    expect(
      calls.some(args =>
        args.includes(
          `repos/owner/repo/actions/workflows/claude-code-review.yml/runs?head_sha=${SHA}&per_page=1`
        )
      )
    ).toBe(true);
  });

  const reasons: [string, Options, string][] = [
    ['no run', { runs: [] }, 'The PR has no review run for its head commit.'],
    [
      'a run in progress',
      { runs: [{ id: 55, status: 'in_progress' }] },
      'The review run for the head commit is in progress.',
    ],
    [
      'a green Review',
      { jobs: [green('Review', 2)], runs: DONE },
      'Review is green.',
    ],
    [
      'a Review that is cancelled',
      {
        jobs: [{ conclusion: 'cancelled', id: 2, name: 'Review' }],
        runs: DONE,
      },
      'Review is `cancelled`, not failed, so there is nothing to re-run.',
    ],
    [
      'a missing Review',
      { jobs: [], runs: DONE },
      'Review is `missing`, not failed, so there is nothing to re-run.',
    ],
    [
      'a Review with no conclusion',
      { jobs: [{ conclusion: null, id: 2, name: 'Review' }], runs: DONE },
      'Review is `missing`, not failed, so there is nothing to re-run.',
    ],
    [
      'a Run Claude that failed',
      { jobs: [failed('Run Claude', 1), failed('Review', 2)], runs: DONE },
      'Run Claude failed, so a full re-run is necessary.',
    ],
  ];

  it.each(reasons)('exits 2 with a line for %s', (_name, options, line) => {
    const out = vi.fn();
    const { calls, gh } = fake(options);

    expect(run(['7'], ENV, gh, out)).toBe(2);
    expect(out).toHaveBeenCalledWith(line);
    expect(calls.some(args => args.includes('POST'))).toBe(false);
  });

  it('exits 1 for an empty token', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { calls, gh } = fake({});

    expect(run(['7'], { ...ENV, GH_TOKEN: '' }, gh, vi.fn())).toBe(1);
    expect(error).toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it('prints the first line of a failed call and exits 1', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh: Gh = () => {
      throw new Error('HTTP 403\nsecond line');
    };

    expect(run(['7'], ENV, gh, vi.fn())).toBe(1);
    expect(error).toHaveBeenCalledWith('The re-run failed: HTTP 403.');
  });

  it('prints the usage for a bad PR number or repo', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh: Gh = () => '';

    expect(run(['0'], ENV, gh, vi.fn())).toBe(1);
    expect(run([], ENV, gh, vi.fn())).toBe(1);
    expect(run(['7'], { GH_TOKEN: 'token' }, gh, vi.fn())).toBe(1);
    expect(error).toHaveBeenCalledTimes(3);
  });

  // The script reads the jobs by name, so the names must be the ones that the workflow has (plan C1406).
  it('finds the jobs by the names that claude-code-review.yml has', () => {
    const out = vi.fn();
    const { calls, gh } = fake({
      jobs: [
        green(reviewJob().name ?? '', 1),
        failed(countJob().name ?? '', 2),
      ],
      runs: DONE,
    });

    expect(run(['7'], ENV, gh, out)).toBe(0);
    expect(calls.at(-1)).toContain('repos/owner/repo/actions/jobs/2/rerun');
  });

  it('takes the repo from GITHUB_REPOSITORY', () => {
    const { gh } = fake({ runs: [] });

    expect(
      run(
        ['7'],
        { GH_TOKEN: 'token', GITHUB_REPOSITORY: 'owner/repo' },
        gh,
        vi.fn()
      )
    ).toBe(2);
  });
});
