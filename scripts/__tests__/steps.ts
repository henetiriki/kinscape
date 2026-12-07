import type { Step } from '@ks/scripts/__tests__/types';

// One `NAME=value` word at the start of a shell command. A value is plain, or an arithmetic
// expansion such as `$((JOB_INDEX + 1))`, which holds spaces. The three value forms start with
// different characters, so the match cannot backtrack.
const ASSIGNMENT = /^[A-Z_]+=(?:\$\(\([^)]*\)\)|[^\s$]|\$(?!\(\())+\s+/;

const withoutAssignments = (run: string): string => {
  const rest = run.replace(ASSIGNMENT, '');

  return rest === run ? run : withoutAssignments(rest);
};

// Matches the step that runs a command, with or without arguments or leading assignments.
// `npm run e2e` is the step, and `npm run e2e:install` is not.
export const runs = (command: string) => (step: Step) => {
  const run = withoutAssignments(step.run ?? '');

  return run === command || run.startsWith(`${command} `);
};
