import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

import { run } from '@ks/scripts/review-count.mts';

const ENV = { GH_REPO: 'owner/repo' };
const reviewer = { __typename: 'Bot', login: 'github-actions' };
const person = { __typename: 'User', login: 'github-actions' };

type Node = { author: null | typeof reviewer; isResolved: boolean };

const node = ({ author, isResolved }: Node) => ({
  comments: { nodes: [{ author }] },
  isResolved,
});

// One reply per page. `cursor: false` says there is a next page and names no cursor.
const fake = (pages: { cursor?: false; nodes: Node[] }[]) => {
  const calls: string[][] = [];
  const gh: Gh = args => {
    calls.push(args);
    const after = args.find(arg => arg.startsWith('after='));
    const index = after === undefined ? 0 : Number(after.slice(6));
    const page = pages[index];
    const more = index < pages.length - 1;

    return JSON.stringify({
      data: {
        repository: {
          pullRequest: {
            reviewThreads: {
              nodes: page.nodes.map(node),
              pageInfo: {
                endCursor:
                  more && page.cursor !== false ? `${index + 1}` : null,
                hasNextPage: more,
              },
            },
          },
        },
      },
    });
  };

  return { calls, gh };
};

describe('review-count run', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exits 0 when the PR has no thread', () => {
    const out = vi.fn();
    const { gh } = fake([{ nodes: [] }]);

    expect(run(['7'], ENV, gh, out)).toBe(0);
    expect(out).toHaveBeenCalledWith('The review has no open findings.');
  });

  it('fails on an open thread of the reviewer', () => {
    const out = vi.fn();
    const { gh } = fake([{ nodes: [{ author: reviewer, isResolved: false }] }]);

    expect(run(['7'], ENV, gh, out)).toBe(1);
    expect(out).toHaveBeenCalledWith(
      '::error::The review has open findings: 1 unresolved threads.'
    );
  });

  it('ignores a resolved thread', () => {
    const { gh } = fake([{ nodes: [{ author: reviewer, isResolved: true }] }]);

    expect(run(['7'], ENV, gh, vi.fn())).toBe(0);
  });

  it('ignores a thread that a person or a deleted account started', () => {
    const { gh } = fake([
      {
        nodes: [
          { author: person, isResolved: false },
          { author: null, isResolved: false },
        ],
      },
    ]);

    expect(run(['7'], ENV, gh, vi.fn())).toBe(0);
  });

  it('counts the threads of every page, and reads no issue comment', () => {
    const out = vi.fn();
    const { calls, gh } = fake([
      { nodes: [{ author: reviewer, isResolved: false }] },
      { nodes: [{ author: reviewer, isResolved: false }] },
    ]);

    expect(run(['7'], ENV, gh, out)).toBe(1);
    expect(out).toHaveBeenCalledWith(
      '::error::The review has open findings: 2 unresolved threads.'
    );
    expect(calls).toHaveLength(2);
    expect(calls.flat().some(arg => arg.includes('issues/'))).toBe(false);
  });

  it('fails on a page with a next page and no cursor', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { gh } = fake([{ cursor: false, nodes: [] }, { nodes: [] }]);

    expect(run(['7'], ENV, gh, vi.fn())).toBe(1);
    expect(error).toHaveBeenCalledWith(
      '::error::A page of review threads has a next page but no cursor.'
    );
  });

  it('prints the error of a failed call and exits 1', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh: Gh = () => {
      throw new Error('rate limit');
    };

    expect(run(['7'], ENV, gh, vi.fn())).toBe(1);
    expect(error).toHaveBeenCalledWith('#7: rate limit');
  });

  it('prints the usage for a bad PR number or repo', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh: Gh = () => '';

    expect(run(['x'], ENV, gh, vi.fn())).toBe(1);
    expect(run([], ENV, gh, vi.fn())).toBe(1);
    expect(run(['7'], {}, gh, vi.fn())).toBe(1);
    expect(error).toHaveBeenCalledTimes(3);
  });

  it('takes the repo from GITHUB_REPOSITORY', () => {
    const { gh } = fake([{ nodes: [] }]);

    expect(run(['7'], { GITHUB_REPOSITORY: 'owner/repo' }, gh, vi.fn())).toBe(
      0
    );
  });
});
