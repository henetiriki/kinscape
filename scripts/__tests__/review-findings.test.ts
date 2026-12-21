import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

import { run } from '@ks/scripts/review-findings.mts';

const ENV = { GH_REPO: 'owner/repo' };
const SHA = 'b'.repeat(40);
const PLAN = 'plans/chores/C1-x.md';

type Post = { args: string[]; input: string | undefined };

const fake = (
  files: string[],
  { failPost = false }: { failPost?: boolean } = {}
) => {
  const posts: Post[] = [];
  const gh: Gh = (args, input) => {
    const path = args.find(arg => arg.startsWith('repos/')) ?? '';

    if (path.endsWith('/pulls/7/comments')) {
      posts.push({ args, input });

      if (failPost) {
        throw new Error('HTTP 422\nbad line');
      }

      return '{}';
    }

    if (path.endsWith('/pulls/7/files')) {
      return files.map(filename => JSON.stringify({ filename })).join('\n');
    }

    return JSON.stringify({ head: { sha: SHA } });
  };

  return { gh, posts };
};

const reader = (text: string | undefined) => (): string => {
  if (text === undefined) {
    throw new Error('ENOENT');
  }

  return text;
};

const list = (...items: { body: string; path: string }[]) =>
  JSON.stringify(items);

// A run that fails: it exits 1, logs an error, and returns the posts that it made.
const failedRun = (text: string | undefined) => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { gh, posts } = fake(['a.ts']);

  expect(run(['7', 'f.json'], ENV, gh, vi.fn(), reader(text))).toBe(1);
  expect(error).toHaveBeenCalled();

  return posts;
};

// The post of a finding on a file outside the diff `files`.
const movedPost = (files: string[]) => {
  const { gh, posts } = fake(files);

  run(
    ['7', 'f.json'],
    ENV,
    gh,
    vi.fn(),
    reader(list({ body: 'Gap.', path: 'lib/other.ts' }))
  );

  return posts[0];
};

describe('review-findings run', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts a finding on its own file, with the body on stdin', () => {
    const out = vi.fn();
    const { gh, posts } = fake(['a.ts', PLAN]);
    const body = 'Use $(whoami) and `id` here.';

    expect(
      run(['7', 'f.json'], ENV, gh, out, reader(list({ body, path: 'a.ts' })))
    ).toBe(0);
    expect(posts).toHaveLength(1);
    expect(posts[0].args).toEqual([
      'api',
      'repos/owner/repo/pulls/7/comments',
      '-f',
      `commit_id=${SHA}`,
      '-f',
      'path=a.ts',
      '-f',
      'subject_type=file',
      '-F',
      'body=@-',
    ]);
    expect(posts[0].input).toBe(body);
  });

  it('posts nothing for an empty list', () => {
    const { gh, posts } = fake(['a.ts']);

    expect(run(['7', 'f.json'], ENV, gh, vi.fn(), reader('[]'))).toBe(0);
    expect(posts).toHaveLength(0);
  });

  it('exits 1 for a missing file', () => {
    expect(failedRun(undefined)).toHaveLength(0);
  });

  it.each([
    ['bad JSON', '{'],
    ['an object', '{}'],
    ['a non-object item', '[1]'],
    ['a null item', '[null]'],
    ['an empty path', '[{"body":"x","path":""}]'],
    ['a missing body', '[{"path":"a.ts"}]'],
    ['an empty body', '[{"body":"","path":"a.ts"}]'],
    ['a number body', '[{"body":1,"path":"a.ts"}]'],
  ])('exits 1 and posts nothing for %s', (_name, text) => {
    expect(failedRun(text)).toHaveLength(0);
  });

  it('ignores other keys', () => {
    const { gh, posts } = fake(['a.ts']);
    const text = JSON.stringify([{ body: 'x', line: 3, path: 'a.ts' }]);

    expect(run(['7', 'f.json'], ENV, gh, vi.fn(), reader(text))).toBe(0);
    expect(posts).toHaveLength(1);
  });

  it('posts more than ten findings with no cap', () => {
    const { gh, posts } = fake(['a.ts']);
    const items = Array.from({ length: 11 }, (_, index) => ({
      body: `finding ${index}`,
      path: 'a.ts',
    }));

    expect(
      run(['7', 'f.json'], ENV, gh, vi.fn(), reader(JSON.stringify(items)))
    ).toBe(0);
    expect(posts).toHaveLength(11);
  });

  it('moves a finding on a file outside the diff to the plan file', () => {
    const post = movedPost(['a.ts', PLAN]);

    expect(post.args).toContain(`path=${PLAN}`);
    expect(post.input).toBe('On `lib/other.ts`:\n\nGap.');
  });

  it('moves a finding to the first diff path when the diff has no plan', () => {
    const post = movedPost(['a.ts', 'b.ts']);

    expect(post.args).toContain('path=a.ts');
    expect(post.input).toBe('On `lib/other.ts`:\n\nGap.');
  });

  it('exits 1 on the first failed post', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { gh, posts } = fake(['a.ts'], { failPost: true });
    const text = list({ body: 'x', path: 'a.ts' }, { body: 'y', path: 'a.ts' });

    expect(run(['7', 'f.json'], ENV, gh, vi.fn(), reader(text))).toBe(1);
    expect(posts).toHaveLength(1);
    expect(error).toHaveBeenCalledWith('#7: HTTP 422\nbad line');
  });

  it('prints the usage for bad arguments', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh: Gh = () => '';

    expect(run(['7'], ENV, gh, vi.fn(), reader('[]'))).toBe(1);
    expect(run([], ENV, gh, vi.fn(), reader('[]'))).toBe(1);
    expect(run(['x', 'f.json'], ENV, gh, vi.fn(), reader('[]'))).toBe(1);
    expect(run(['7', 'f.json'], {}, gh, vi.fn(), reader('[]'))).toBe(1);
    expect(error).toHaveBeenCalledTimes(4);
  });

  it('takes the repo from GITHUB_REPOSITORY', () => {
    const { gh } = fake(['a.ts']);

    expect(
      run(
        ['7', 'f.json'],
        { GITHUB_REPOSITORY: 'owner/repo' },
        gh,
        vi.fn(),
        reader('[]')
      )
    ).toBe(0);
  });
});
