import type { ClosedIssue } from '@ks/scripts/__tests__/types';

// The `closingIssuesReferences` that `gh pr view` prints for a PR of `prRepo` that closes these issues.
export const closingReferences = (issues: ClosedIssue[], prRepo: string) =>
  issues.map(({ number, repo = prRepo }) => {
    const [login, name] = repo.split('/');

    return { number, repository: { name, owner: { login } } };
  });
