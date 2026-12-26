import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

import { muteConsole } from '@ks/scripts/__tests__/console';
import { run } from '@ks/scripts/render-ready.mts';

const ENV = { GH_REPO: 'owner/repo' };
const URL = 'https://github.com/owner/repo/actions/runs/123';
const LABELLED = { isDraft: true, labels: [{ name: 'ready-after-render' }] };

describe('render-ready', () => {
  muteConsole();

  let gh: ReturnType<typeof vi.fn<Gh>>;

  const go = (
    prs: object[],
    result = 'success',
    failing?: 'edit' | 'list' | 'ready'
  ): number => {
    gh = vi.fn<Gh>(args => {
      if (args[1] === 'list') {
        if (failing === 'list') {
          throw new Error('list down');
        }

        return JSON.stringify(prs);
      }

      if (failing === args[1]) {
        throw new Error(`${args[1]} down`);
      }

      return '';
    });

    return run(['chore/C1-x', result, URL], ENV, { gh });
  };
  const calls = () => gh.mock.calls.map(([args]) => args.slice(0, 3).join(' '));

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists the open PRs of the branch', () => {
    go([]);

    expect(gh.mock.calls[0][0]).toEqual([
      'pr',
      'list',
      '--head',
      'chore/C1-x',
      '--state',
      'open',
      '--json',
      'number,isDraft,labels',
    ]);
  });

  it('marks a draft PR ready and removes the label after a good run', () => {
    expect(go([{ ...LABELLED, number: 7 }])).toBe(0);
    expect(calls()).toEqual(['pr list --head', 'pr ready 7', 'pr edit 7']);
    expect(gh.mock.calls[2][0]).toContain('ready-after-render');
  });

  it('only removes the label from a PR that is already ready', () => {
    go([{ ...LABELLED, isDraft: false, number: 7 }]);

    expect(calls()).toEqual(['pr list --head', 'pr edit 7']);
  });

  it('does nothing for a PR without the label', () => {
    expect(
      go([{ isDraft: true, labels: [{ name: 'other' }], number: 7 }])
    ).toBe(0);
    expect(calls()).toEqual(['pr list --head']);
  });

  it('posts one comment with the run link after a failed run, and keeps the label', () => {
    expect(go([{ ...LABELLED, number: 7 }], 'failure')).toBe(0);
    expect(calls()).toEqual(['pr list --head', 'pr comment 7']);
    expect(gh.mock.calls[1][1]).toContain(URL);
  });

  it.each(['edit', 'list', 'ready'] as const)(
    'fails when %s fails',
    failing => {
      expect(go([{ ...LABELLED, number: 7 }], 'success', failing)).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('Render ready:')
      );
    }
  );

  it('fails when the comment fails', () => {
    gh = vi.fn<Gh>(args => {
      if (args[1] === 'comment') {
        throw new Error('comment down');
      }

      return JSON.stringify([{ ...LABELLED, number: 7 }]);
    });

    expect(run(['b', 'failure', URL], ENV, { gh })).toBe(1);
  });

  it.each([
    [[], ENV],
    [['b', 'success'], ENV],
    [['b', 'success', 'https://example.com/x'], ENV],
    [['b', 'success', URL], {}],
  ])('rejects %j with env %j', (args, env) => {
    gh = vi.fn<Gh>();

    expect(run(args, env, { gh })).toBe(1);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('Usage')
    );
    expect(gh).not.toHaveBeenCalled();
  });
});
