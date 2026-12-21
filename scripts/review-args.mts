const NUMBER = /^[1-9]\d*$/;
const REPO = /^[\w.-]+\/[\w.-]+$/;

/** The repo that the script works on: GH_REPO, or the GITHUB_REPOSITORY that Actions sets. */
export const repoOf = (env: Record<string, string | undefined>): string =>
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
