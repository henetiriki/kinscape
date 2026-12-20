import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Gh, RollupItem, UpdateBranchPr } from '@ks/scripts/types.ts';

import { REQUIRED, run } from '@ks/scripts/update-branch.mts';

const item = (name: string, result: string): RollupItem =>
  name.includes('/')
    ? { __typename: 'StatusContext', context: name, state: result }
    : {
        __typename: 'CheckRun',
        conclusion: result === 'PENDING' ? '' : result,
        name,
        status: result === 'PENDING' ? 'IN_PROGRESS' : 'COMPLETED',
      };

const rollup = (override: Record<string, string> = {}): RollupItem[] =>
  REQUIRED.map(name => item(name, override[name] ?? 'SUCCESS'));

const pr = (
  number: number,
  enabledAt: string,
  extra: Partial<UpdateBranchPr> = {}
): UpdateBranchPr => ({
  autoMergeRequest: { enabledAt },
  headRefOid: `sha${number}`,
  isCrossRepository: false,
  isDraft: false,
  mergeable: 'MERGEABLE',
  number,
  reviewDecision: 'APPROVED',
  statusCheckRollup: rollup(),
  ...extra,
});

const env = { BOT_TOKEN: 't', GH_REPO: 'o/r' };

describe('update-branch', () => {
  const log = vi.fn();
  const bot = vi.fn<Gh>();

  const fakeGh =
    (prs: UpdateBranchPr[], behind: Record<number, 'fail' | number>): Gh =>
    args => {
      if (args[0] === 'pr') return JSON.stringify(prs);

      const sha = args[1]?.split('...')[1] ?? '';
      const found = prs.find(p => p.headRefOid === sha);
      const value = behind[found?.number ?? 0] ?? 0;

      if (value === 'fail') throw Object.assign(new Error('x'), { status: 1 });

      return `${value}\n`;
    };

  beforeEach(() => {
    log.mockReset();
    bot.mockReset();
    bot.mockReturnValue('');
  });

  it('updates only the PR whose auto-merge started first (D1)', () => {
    const prs = [pr(1, '2026-01-02T00:00:00Z'), pr(2, '2026-01-01T00:00:00Z')];

    expect(run(env, fakeGh(prs, { 1: 3, 2: 5 }), bot, log)).toBe(0);
    expect(bot).toHaveBeenCalledTimes(1);
    expect(bot).toHaveBeenCalledWith(['pr', 'update-branch', '2']);
  });

  it('skips a PR that is not ready', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', { isDraft: true }),
      pr(2, '2026-01-01T00:00:00Z', { isCrossRepository: true }),
      pr(3, '2026-01-01T00:00:00Z', { autoMergeRequest: null }),
      pr(4, '2026-01-01T00:00:00Z', { reviewDecision: 'REVIEW_REQUIRED' }),
      pr(5, '2026-01-01T00:00:00Z', { mergeable: 'CONFLICTING' }),
      pr(6, '2026-01-01T00:00:00Z', { mergeable: 'UNKNOWN' }),
      pr(7, '2026-01-01T00:00:00Z', {
        statusCheckRollup: rollup({ quality: 'FAILURE' }),
      }),
      pr(8, '2026-01-01T00:00:00Z', {
        statusCheckRollup: rollup({ 'codecov/patch': 'ERROR' }),
      }),
    ];
    const behind = Object.fromEntries(prs.map(p => [p.number, 1]));

    run(env, fakeGh(prs, behind), bot, log);

    expect(bot).not.toHaveBeenCalled();
  });

  it('treats a neutral or skipped required check as passed', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', {
        statusCheckRollup: rollup({ e2e: 'SKIPPED', quality: 'NEUTRAL' }),
      }),
    ];

    run(env, fakeGh(prs, { 1: 1 }), bot, log);

    expect(bot).toHaveBeenCalledWith(['pr', 'update-branch', '1']);
  });

  it('ignores a failed check that is not required', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', {
        statusCheckRollup: [...rollup(), item('extra', 'FAILURE')],
      }),
    ];

    run(env, fakeGh(prs, { 1: 1 }), bot, log);

    expect(bot).toHaveBeenCalledTimes(1);
  });

  it('does not update a PR that is up to date', () => {
    run(env, fakeGh([pr(1, '2026-01-01T00:00:00Z')], { 1: 0 }), bot, log);

    expect(bot).not.toHaveBeenCalled();
  });

  it('stops while a ready PR that is up to date has a pending check', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', {
        statusCheckRollup: rollup({ test: 'PENDING' }),
      }),
      pr(2, '2026-01-02T00:00:00Z'),
    ];

    run(env, fakeGh(prs, { 1: 0, 2: 4 }), bot, log);

    expect(bot).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('#1'));
  });

  it('stops while a PR with an unknown mergeability is in flight', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', {
        mergeable: 'UNKNOWN',
        statusCheckRollup: rollup({ test: 'PENDING' }),
      }),
      pr(2, '2026-01-02T00:00:00Z'),
    ];

    run(env, fakeGh(prs, { 1: 0, 2: 4 }), bot, log);

    expect(bot).not.toHaveBeenCalled();
  });

  it('stops while a required check has not reported', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', {
        statusCheckRollup: rollup().slice(1),
      }),
      pr(2, '2026-01-02T00:00:00Z'),
    ];

    run(env, fakeGh(prs, { 1: 0, 2: 4 }), bot, log);

    expect(bot).not.toHaveBeenCalled();
  });

  it('does not count a PR with a failed required check as in flight', () => {
    const prs = [
      pr(1, '2026-01-01T00:00:00Z', {
        statusCheckRollup: rollup({ quality: 'FAILURE', test: 'PENDING' }),
      }),
      pr(2, '2026-01-02T00:00:00Z'),
    ];

    run(env, fakeGh(prs, { 1: 0, 2: 4 }), bot, log);

    expect(bot).toHaveBeenCalledWith(['pr', 'update-branch', '2']);
  });

  it('continues with the next PR when an update fails', () => {
    const prs = [pr(1, '2026-01-01T00:00:00Z'), pr(2, '2026-01-02T00:00:00Z')];

    bot.mockImplementationOnce(() => {
      throw Object.assign(new Error('secret text'), { status: 1 });
    });

    expect(run(env, fakeGh(prs, { 1: 1, 2: 1 }), bot, log)).toBe(0);
    expect(bot).toHaveBeenNthCalledWith(1, ['pr', 'update-branch', '1']);
    expect(bot).toHaveBeenNthCalledWith(2, ['pr', 'update-branch', '2']);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('exit status 1'));
    expect(log).not.toHaveBeenCalledWith(
      expect.stringContaining('secret text')
    );
  });

  it('reports an unknown exit status of a failed update', () => {
    bot.mockImplementationOnce(() => {
      throw new Error('x');
    });

    run(env, fakeGh([pr(1, '2026-01-01T00:00:00Z')], { 1: 1 }), bot, log);

    expect(log).toHaveBeenCalledWith(expect.stringContaining('unknown'));
  });

  it('counts a PR as not behind when the compare read fails', () => {
    run(env, fakeGh([pr(1, '2026-01-01T00:00:00Z')], { 1: 'fail' }), bot, log);

    expect(bot).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('exit status 1'));
  });

  it('treats a compare read with no status as an unknown status', () => {
    const gh: Gh = args => {
      if (args[0] === 'pr')
        return JSON.stringify([pr(1, '2026-01-01T00:00:00Z')]);

      throw new Error('x');
    };

    run(env, gh, bot, log);

    expect(log).toHaveBeenCalledWith(expect.stringContaining('unknown'));
  });

  it('logs when no PR is ready', () => {
    expect(run(env, fakeGh([], {}), bot, log)).toBe(0);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('No ready'));
  });

  it('fails on a bad environment', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(
      run({ BOT_TOKEN: 't', GH_REPO: 'bad' }, fakeGh([], {}), bot, log)
    ).toBe(1);
    expect(run({ GH_REPO: 'o/r' }, fakeGh([], {}), bot, log)).toBe(1);
    expect(run({ BOT_TOKEN: 't' }, fakeGh([], {}), bot, log)).toBe(1);
    spy.mockRestore();
  });

  it('fails when the list read fails', () => {
    const gh: Gh = () => {
      throw Object.assign(new Error('x'), { status: 4 });
    };

    expect(run(env, gh, bot, log)).toBe(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('exit status 4'));
  });

  it('fails when the list read has no exit status', () => {
    const gh: Gh = () => {
      throw new Error('x');
    };

    expect(run(env, gh, bot, log)).toBe(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('unknown'));
  });
});
