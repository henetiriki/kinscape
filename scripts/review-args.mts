import type { Env } from '#ks/scripts/types.ts';

export const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;

/** The repo that the script works on: GH_REPO, or the GITHUB_REPOSITORY that Actions sets. */
export const repoOf = (env: Env): string =>
  env.GH_REPO || env.GITHUB_REPOSITORY || '';

/** Whether `raw` is a PR number and `repo` is `<owner>/<repo>`. */
export const isTarget = (raw: string | undefined, repo: string): boolean =>
  NUMBER.test(raw ?? '') && REPO.test(repo);

/** The exit code of `action`, or 1 with the PR and the message logged if its `gh` call throws. */
export const guarded = (
  raw: string | undefined,
  action: () => number
): number => {
  try {
    return action();
  } catch (error) {
    console.error(`#${raw}: ${(error as Error).message}`);

    return 1;
  }
};

/** The exit code of `action` on the PR number in `args` and GH_REPO, or 1 with `usage` logged if one is not valid. */
export const withTarget = (
  args: string[],
  env: Env,
  usage: string,
  action: (raw: string, repo: string) => number
): number => {
  const [raw] = args;
  const repo = env.GH_REPO ?? '';

  if (!isTarget(raw, repo)) {
    console.error(usage);

    return 1;
  }

  return action(raw, repo);
};
