// An issue that a PR closes. `repo` is `owner/repo` of the issue, for one in another repository.
export type ClosedIssue = { number: number; repo?: string };

// A job of a workflow, as the tests read it from the YAML.
export type Job = {
  concurrency?: { group: string; queue?: string } | string;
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

// The arguments and the environment of one run of a script.
export type UsageRow = [string[], Record<string, string | undefined>];

// A Boundary version of a test fixture. A missing field gets a valid value.
export type Version = {
  cites?: string[];
  confidence?: string;
  contested?: boolean;
  coordinates?: unknown;
  endKind?: null | string;
  level?: string;
  polity?: string;
  source?: string;
  startKind?: string;
  validFrom?: number;
  validTo?: null | number;
};
