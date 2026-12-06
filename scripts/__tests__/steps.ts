import type { Step } from '@ks/scripts/__tests__/types';

// Matches the step that runs a command, with or without arguments. `npm run e2e` is the step, and
// `npm run e2e:install` is not.
export const runs = (command: string) => (step: Step) =>
  step.run === command || step.run?.startsWith(`${command} `) === true;
