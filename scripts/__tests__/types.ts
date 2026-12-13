// A job of a workflow, as the tests read it from the YAML.
export type Job = {
  if?: string;
  needs?: string | string[];
  outputs?: Record<string, string>;
  permissions?: Record<string, string>;
  steps?: Step[];
};

// The `run` job of claude-run.yml, as the tests read it from the YAML.
export type RunJob = { steps: Step[]; 'timeout-minutes'?: number };

// A step of a workflow job, as the tests read it from the YAML.
export type Step = {
  'continue-on-error'?: boolean;
  env?: Record<string, string>;
  id?: string;
  if?: string;
  name?: string;
  run?: string;
  shell?: string;
  'timeout-minutes'?: number;
  uses?: string;
  with?: Record<string, unknown>;
};
