import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import type { Job } from '@ks/scripts/__tests__/types';

import { evaluate } from '@ks/scripts/__tests__/expression';
import { runScript } from '@ks/scripts/__tests__/run-script';

// Plan C1406: `/recheck` re-runs only the `Review` job (claude-recheck.yml). A `@claude` request that
// resolves findings does the same in a follow-up job (claude-respond.yml).
type Workflow = {
  jobs: Record<string, { name?: string } & Job>;
  on: Record<string, { types?: string[] }>;
  'run-name': string;
};

const load = (file: string) =>
  parse(
    readFileSync(join(process.cwd(), '.github/workflows', file), 'utf8')
  ) as Workflow;
const recheck = () => load('claude-recheck.yml');
const job = () => recheck().jobs.recheck;
const flat = (text = '') => text.replace(/\s+/g, ' ').trim();
// The condition that a run-name asks before it picks the title.
const titleCondition = (runName: string) =>
  flat(runName)
    .split(' && format(')[0]
    .replace(/^\$\{\{ /, '');
const TITLE = 'C.1: a title';

type Comment = {
  association?: string;
  body?: string;
  pull?: boolean;
  state?: string;
};

const githubFor = ({
  association = 'OWNER',
  body = '/recheck',
  pull = true,
  state = 'open',
}: Comment) => ({
  event: {
    comment: { author_association: association, body },
    issue: {
      pull_request: pull ? { url: 'x' } : undefined,
      state,
      title: TITLE,
    },
  },
});

describe('the Recheck workflow', () => {
  it('starts on a new comment and on nothing else', () => {
    expect(recheck().on).toEqual({ issue_comment: { types: ['created'] } });
    expect(job().name).toBe('Recheck');
  });

  it('gives its jobs the least permissions', () => {
    expect(job().permissions).toEqual({
      actions: 'write',
      contents: 'read',
      issues: 'write',
      'pull-requests': 'read',
    });
  });

  const cases: [string, Comment, boolean][] = [
    ['a /recheck by the owner', {}, true],
    ['a /recheck by a member', { association: 'MEMBER' }, true],
    ['a /recheck by a collaborator', { association: 'COLLABORATOR' }, true],
    ['a /RECHECK, which GitHub reads without case', { body: '/RECHECK' }, true],
    [
      'a /recheck with text after it, which the first step trims',
      { body: '/recheck now' },
      true,
    ],
    ['a /recheck by an outsider', { association: 'NONE' }, false],
    ['a /recheck by a contributor', { association: 'CONTRIBUTOR' }, false],
    ['a /recheck on an issue', { pull: false }, false],
    ['a /recheck on a closed PR', { state: 'closed' }, false],
    [
      'a comment that does not start with /recheck',
      { body: 'a /recheck' },
      false,
    ],
    ['an empty comment', { body: '' }, false],
  ];

  // The run-name repeats the job's `if:`, because a title cannot see job results.
  it.each(cases)('%s', (_name, comment, runs) => {
    const github = githubFor(comment);

    expect(evaluate(job().if ?? '', github)).toBe(runs);
    expect(evaluate(recheck()['run-name'], github)).toBe(
      `${runs ? 'Recheck' : 'Skipped Recheck'}: ${TITLE}`
    );
  });

  it('repeats the job condition in the run-name', () => {
    expect(titleCondition(recheck()['run-name'])).toBe(flat(job().if));
  });

  const steps = () => job().steps ?? [];
  const trim = () => steps()[0];
  // The env name that holds the comment body.
  const bodyVar = () =>
    Object.entries(trim().env ?? {}).find(([, value]) =>
      value.includes('github.event.comment.body')
    )?.[0] ?? '';
  const trimmed = (body: string) =>
    runScript(trim().run, {}, { [bodyVar()]: body });

  it('reads the comment body from env, never from the script', () => {
    expect(bodyVar()).not.toBe('');
    expect(trim().run).not.toContain('${{');
  });

  it.each([
    '/recheck',
    '/recheck  ',
    '/recheck\n',
    '/RECHECK',
    '/recheck \n\t',
  ])('goes on for %j', body => {
    const bare = trimmed('/recheck');
    const result = trimmed(body);

    expect(result.status).toBe(0);
    expect(result.outputs).toBe(bare.outputs);
  });

  it.each(['/recheck now', '/recheck\nplease', '/rechecking', '/recheck: why'])(
    'ends green and goes no further for %j',
    body => {
      const result = trimmed(body);

      expect(result.status).toBe(0);
      expect(result.stdout).not.toContain('::error');
      expect(result.outputs).not.toBe(trimmed('/recheck').outputs);
    }
  );

  it('reacts with eyes, then fetches main’s scripts and runs the re-run script', () => {
    const list = steps();
    const react = list.findIndex(step => step.run?.includes('eyes'));
    const checkout = list.findIndex(step =>
      step.uses?.startsWith('actions/checkout@')
    );
    const rerun = list.findIndex(step =>
      step.run?.includes('node scripts/review-rerun.mts "$PR"')
    );

    expect(list[react]['continue-on-error']).toBe(true);
    expect(checkout).toBeGreaterThan(react);
    expect(list[checkout].with).toMatchObject({ ref: 'main' });
    expect(list[checkout].with?.['sparse-checkout']).toContain('scripts');
    expect(list[checkout].with?.['sparse-checkout']).toContain('.nvmrc');
    expect(
      list.some(step => step.uses?.startsWith('actions/setup-node@'))
    ).toBe(true);
    expect(rerun).toBeGreaterThan(checkout);
  });

  // `node` prints $LINE and exits with $CODE, as review-rerun.mts does.
  const post = (code: string, line = 'Review is green.') => {
    const step = steps().find(item => item.run?.includes('review-rerun.mts'));

    return runScript(
      step?.run,
      {
        gh: 'echo "$*" >> "$LOG"',
        node: `echo "${line}"; exit ${code}`,
      },
      { GH_REPO: 'owner/repo', GH_TOKEN: 'token', PR: '7' },
      step?.shell === 'bash' ? ['-e', '-o', 'pipefail'] : ['-e']
    );
  };

  it('posts nothing when the script exits 0: it re-ran the job', () => {
    const { log, status } = post('0', 'Re-ran the Review job.');

    expect(status).toBe(0);
    expect(log).toBe('');
  });

  it.each(['2', '1'])(
    'posts the line of the script as one PR comment when it exits %s',
    code => {
      const { log } = post(code, 'Review is green.');

      expect(log.trim().split('\n')).toHaveLength(1);
      expect(log).toContain('api repos/owner/repo/issues/7/comments');
      expect(log).toContain('-f body=Review is green.');
    }
  );

  it('ends green after it posts a line', () => {
    expect(post('2').status).toBe(0);
    expect(post('1').status).toBe(0);
  });
});

describe('the rerun job of claude-respond.yml', () => {
  const rerun = () => load('claude-respond.yml').jobs.rerun;

  it('runs after a respond job that succeeded, on a PR', () => {
    expect(rerun().name).toBe('Re-run Review');
    expect(rerun().needs).toBe('respond');
    expect(rerun().if).toBe(
      'github.event.issue.pull_request || github.event.pull_request'
    );
  });

  it('runs on a PR, not an issue', () => {
    const run = (github: object) => evaluate(rerun().if ?? '', github);

    expect(
      run({ event: { issue: { pull_request: { url: 'x' } } } })
    ).toBeTruthy();
    expect(run({ event: { pull_request: { number: 7 } } })).toBeTruthy();
    expect(run({ event: { issue: { number: 7 } } })).toBeFalsy();
  });

  it('has the permissions that a re-run needs', () => {
    expect(rerun().permissions).toEqual({
      actions: 'write',
      contents: 'read',
      'pull-requests': 'read',
    });
  });

  it('fetches main’s scripts and runs the script with the workflow token', () => {
    const steps = rerun().steps ?? [];
    const checkout = steps.find(step =>
      step.uses?.startsWith('actions/checkout@')
    );
    const step = steps.find(item => item.run?.includes('review-rerun.mts'));

    expect(checkout?.with).toMatchObject({ ref: 'main' });
    expect(checkout?.with?.['sparse-checkout']).toContain('scripts');
    expect(step?.env).toMatchObject({ GH_TOKEN: '${{ github.token }}' });
    expect(step?.run).not.toContain('${{');
  });

  // Exit 2 says the job needs no re-run: the line stays in the log. Exit 1 is a real failure.
  it.each([
    ['0', 0],
    ['2', 0],
    ['1', 1],
  ])('turns exit %s of the script into status %s', (code, status) => {
    const step = (rerun().steps ?? []).find(item =>
      item.run?.includes('review-rerun.mts')
    );
    const result = runScript(
      step?.run,
      { node: `echo line; exit ${code}` },
      { GH_REPO: 'owner/repo', GH_TOKEN: 'token', PR_NUMBER: '7' },
      step?.shell === 'bash' ? ['-e', '-o', 'pipefail'] : ['-e']
    );

    expect(result.status).toBe(status);
  });
});
