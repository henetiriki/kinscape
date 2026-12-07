import type { Step } from '@ks/scripts/__tests__/types';

// The `NAME=value` words that a shell command starts with. A value is plain, or an arithmetic
// expansion such as `$((JOB_INDEX + 1))`, which holds spaces.
const ASSIGNMENTS = /^(?:[A-Z_]+=(?:\$\(\([^)]*\)\)|\S)+\s+)+/;

// Matches the step that runs a command, with or without arguments or leading assignments.
// `npm run e2e` is the step, and `npm run e2e:install` is not.
export const runs = (command: string) => (step: Step) => {
  const run = step.run?.replace(ASSIGNMENTS, '');

  return run === command || run?.startsWith(`${command} `) === true;
};
