import type { Mock } from 'vitest';

import { vi } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

// A fake `gh` that answers `gh issue view --json labels` from `issues`, by number. An issue that is
// not there has the labels `others`. `answer` gives the output of every other call.
export const ghWithIssues = (
  issues: Record<number, string[]>,
  others: string[],
  answer: (args: string[]) => string
) =>
  vi.fn<Gh>(args => {
    if (args[0] !== 'issue' || args[1] !== 'view') {
      return answer(args);
    }

    const labels = issues[Number(args[2])] ?? others;

    return JSON.stringify({ labels: labels.map(name => ({ name })) });
  });

// The arguments of each `gh issue edit` call.
export const editArgs = (gh: Mock<Gh>) =>
  gh.mock.calls.filter(([args]) => args[1] === 'edit').map(([args]) => args);

// The arguments of the `gh issue edit` call that takes one label off an issue and adds another.
export const labelSwap = (issue: string, from: string, to: string) => [
  'issue',
  'edit',
  issue,
  '--remove-label',
  from,
  '--add-label',
  to,
];
