import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import type { Gh } from '#ks/scripts/types.ts';

import { ghList } from '#ks/scripts/gh-list.mts';
import { PLAN } from '#ks/scripts/plan-path.mts';

// Posts the findings of a review as file-level comments on a PR.
// Usage: node scripts/review-findings.mts <PR number> <findings file>. GH_REPO or GITHUB_REPOSITORY
// names the repo. The file holds a JSON array of `{ path, body }` objects.
// A missing file, bad JSON or a failed check exits 1 and posts nothing. An empty array posts nothing.
// A finding on a path that the diff lacks goes on the plan file, or else the first diff file, and its
// body starts with a line that names its own path. The script sends each body on stdin as a file
// field, so no shell reads it. The script logs the first failed post and exits 1.
// It imports only Node built-ins and `scripts/` files, so main's copy runs with no `npm ci`.

type Finding = { body: string; path: string };

const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const USAGE =
  'Usage: review-findings <PR number> <findings file>, with GH_REPO or GITHUB_REPOSITORY=<owner>/<repo> set';

const text = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';

const isFinding = (value: unknown): value is Finding =>
  typeof value === 'object' &&
  value !== null &&
  text((value as Finding).path) &&
  text((value as Finding).body);

// The findings of the file, or an error for a file that fails the check.
const parse = (raw: string): Finding[] => {
  const value: unknown = JSON.parse(raw);

  if (!Array.isArray(value) || !value.every(isFinding)) {
    throw new Error(
      'the findings file must hold an array of objects with a non-empty path and body.'
    );
  }

  return value;
};

const post = (
  gh: Gh,
  repo: string,
  raw: string,
  sha: string,
  diff: string[],
  { body, path }: Finding
): void => {
  const target = diff.includes(path)
    ? path
    : (diff.find(file => PLAN.test(file)) ?? diff[0]);

  gh(
    [
      'api',
      `repos/${repo}/pulls/${raw}/comments`,
      '-f',
      `commit_id=${sha}`,
      '-f',
      `path=${target}`,
      '-f',
      'subject_type=file',
      '-F',
      'body=@-',
    ],
    target === path ? body : `On \`${path}\`:\n\n${body}`
  );
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  out: (text: string) => void,
  readFile: (path: string) => string
): number => {
  const [raw, file] = args;
  const repo = env.GH_REPO || env.GITHUB_REPOSITORY || '';

  if (!NUMBER.test(raw ?? '') || file === undefined || !REPO.test(repo)) {
    console.error(USAGE);

    return 1;
  }

  try {
    const findings = parse(readFile(file));

    if (findings.length === 0) {
      out('The review has no findings to post.');

      return 0;
    }

    const base = `repos/${repo}/pulls/${raw}`;
    const { head } = JSON.parse(gh(['api', base])) as { head: { sha: string } };
    const diff = ghList<{ filename: string }>(gh, `${base}/files`).map(
      ({ filename }) => filename
    );

    for (const finding of findings) {
      post(gh, repo, raw as string, head.sha, diff, finding);
    }

    out(`Posted ${findings.length} findings.`);

    return 0;
  } catch (error) {
    console.error(`#${raw}: ${(error as Error).message}`);

    return 1;
  }
};

/* v8 ignore next 11 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(
    process.argv.slice(2),
    process.env,
    (args, input) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
      execFileSync('gh', args, {
        encoding: 'utf8',
        input,
        maxBuffer: 16 * 1024 * 1024,
      }),
    text => console.log(text),
    file => readFileSync(file, 'utf8')
  );
}
