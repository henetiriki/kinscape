import { execFileSync } from 'node:child_process';

import type { Gh } from '#ks/scripts/types.ts';

import { graphql, REVIEWER } from '#ks/scripts/review-threads.mts';

// Counts the unresolved review threads that the reviewer started. The Review check fails above zero.
// Usage: node scripts/review-count.mts <PR number>, with GH_REPO or GITHUB_REPOSITORY naming the repo.
// It exits 0 at zero threads and 1 above zero. A failed `gh` call is logged and the exit code is 1.
// It imports only Node built-ins and `scripts/` files, so main's copy runs with no `npm ci`.

type Page = {
  nodes: {
    comments: {
      nodes: { author: { __typename: string; login: string } | null }[];
    };
    isResolved: boolean;
  }[];
  pageInfo: { endCursor: null | string; hasNextPage: boolean };
};

const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const USAGE =
  'Usage: review-count <PR number>, with GH_REPO or GITHUB_REPOSITORY=<owner>/<repo> set';

const THREADS = `query($owner: String!, $name: String!, $number: Int!, $after: String) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      reviewThreads(first: 100, after: $after) {
        pageInfo { endCursor hasNextPage }
        nodes { isResolved comments(first: 1) { nodes { author { login __typename } } } }
      }
    }
  }
}`;

// The reviewer is `github-actions` of type Bot: the first comment of a thread names who started it.
const started = ({ comments, isResolved }: Page['nodes'][number]): boolean => {
  const author = comments.nodes[0]?.author;

  return (
    !isResolved && author?.login === REVIEWER && author.__typename === 'Bot'
  );
};

// The count of open threads of the reviewer, or `null` for a page that says there is more but names
// no cursor.
const countOpen = (
  gh: Gh,
  pr: Record<string, number | string>
): null | number => {
  let total = 0;
  let after: null | string = null;

  do {
    const page: Page = graphql<{
      repository: { pullRequest: { reviewThreads: Page } };
    }>(gh, THREADS, after === null ? pr : { ...pr, after }).repository
      .pullRequest.reviewThreads;
    const { nodes, pageInfo } = page;

    total += nodes.filter(started).length;

    if (pageInfo.hasNextPage && pageInfo.endCursor === null) {
      return null;
    }

    after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (after !== null);

  return total;
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>,
  gh: Gh,
  out: (text: string) => void
): number => {
  const [raw] = args;
  const repo = env.GH_REPO || env.GITHUB_REPOSITORY || '';

  if (!NUMBER.test(raw ?? '') || !REPO.test(repo)) {
    console.error(USAGE);

    return 1;
  }

  const [owner, name] = repo.split('/');

  try {
    const count = countOpen(gh, { name, number: Number(raw), owner });

    if (count === null) {
      console.error(
        '::error::A page of review threads has a next page but no cursor.'
      );

      return 1;
    }

    if (count > 0) {
      out(
        `::error::The review has open findings: ${count} unresolved threads.`
      );

      return 1;
    }

    out('The review has no open findings.');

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
    text => console.log(text)
  );
}
