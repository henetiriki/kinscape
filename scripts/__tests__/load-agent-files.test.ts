import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import type { Job, Step } from '@ks/scripts/__tests__/types';

import { evaluate } from '@ks/scripts/__tests__/expression';
import { ruleLines, section } from '@ks/scripts/__tests__/markdown';
import {
  MAIN_COPY_CHECK,
  reviewJob,
  stepIndex,
  stepNamed,
} from '@ks/scripts/__tests__/review-workflow';
import { runJob } from '@ks/scripts/__tests__/run-job';
import { runScript } from '@ks/scripts/__tests__/run-script';
import { writeUnder } from '@ks/scripts/__tests__/temp-root';
import { OUTPUT, SHAPES_DIR } from '@ks/scripts/map-shapes.mts';
import { importsOf, missingImports } from '@ks/scripts/rule-imports.mts';

const root = process.cwd();
const read = (file: string) =>
  readFileSync(join(root, '.github/workflows', file), 'utf8');
const agent = (file: string) =>
  readFileSync(join(root, '.github/agent', file), 'utf8');
// A topic file of .claude/rules/topics/, which Claude Code loads whole in every session.
const rules = (file: string) =>
  readFileSync(join(root, '.claude/rules/topics', file), 'utf8');
const packageScripts = () =>
  (
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    }
  ).scripts;
// Where each needle starts in a text, so a test checks the order of instructions. A missing needle
// fails with its own name.
const indexIn = (text: string, label: string) => (needle: string) => {
  const index = text.indexOf(needle);

  expect(index, `${label} has no "${needle}"`).toBeGreaterThan(-1);

  return index;
};

type WorkflowJob = {
  name?: string;
  uses?: string;
  with?: Record<string, unknown>;
};
const jobsOf = (file: string) =>
  (parse(read(file)) as { jobs: Record<string, WorkflowJob> }).jobs;
// A job that calls the shared runner, claude-run.yml.
const callsRunner = (job: WorkflowJob) =>
  job.uses?.includes('/claude-run.yml@') ?? false;
// A text without its line breaks, so the run-name's copy of a condition and the job's compare equal.
const flat = (text = '') => text.replace(/\s+/g, ' ').trim();
// What a run-name asks before it picks the title.
const runNameCondition = (runName: string) => {
  const [before] = flat(runName).split(' && format(');

  return before.replace(/^\$\{\{ /, '');
};

// A job of a workflow that a PR label starts, as the tests read it from the YAML.
type LabelJob = {
  if?: string;
  needs?: string;
  permissions?: Record<string, string>;
  steps?: Step[];
  uses?: string;
  with?: Record<string, unknown>;
};
// The parsed workflow of a run that a PR label starts, and the condition of its run-name.
const labelRun = (file: string) => {
  const workflow = () =>
    parse(read(file)) as {
      jobs: Record<string, LabelJob>;
      on: Record<string, { types?: string[] }>;
      'run-name': string;
    };

  return {
    condition: () => runNameCondition(workflow()['run-name']),
    jobs: () => workflow().jobs,
    workflow,
  };
};
// The title, the body and the comments of an event come from outside the team.
const UNTRUSTED_EVENT_TEXT =
  /github\.event\.pull_request\.(title|body)|github\.event\.(comment|review)/;
// The job that removes the label runs after the run (passed or failed), not after a skip, and a
// label that is already gone (a 404) is no failure. Returns the script of its step.
const unlabelScript = (job: LabelJob, run: string) => {
  const [step] = job.steps ?? [];

  expect(job.needs).toBe(run);
  expect(job.if).toBe(`always() && needs.${run}.result != 'skipped'`);
  expect(job.permissions).toEqual({ 'pull-requests': 'write' });
  expect(step.env).toMatchObject({
    GH_TOKEN: '${{ github.token }}',
    PR: '${{ github.event.pull_request.number }}',
  });
  expect(step.run).toContain('404');

  return step.run;
};

// The review loads these files from main besides .github/agent/ (plans/chores/C588-review-config-from-main.md):
// - The files that CLAUDE.md imports. Claude reads them from the checkout, so the action copies
//   main's files there. The action restores the topic files with .claude/.
// - The plugin marketplace.
// - This workflow. A step compares it with the checkout before Claude runs.
const MARKETPLACE = '.github/claude-plugins/.claude-plugin/marketplace.json';
const REVIEW_WORKFLOW = '.github/workflows/claude-code-review.yml';
// The review reads the Placement and Pattern table rules here, from main's copy.
const ARCHITECTURE = 'docs/architecture.md';
const SPEC_CHECKS = '.github/agent/shared-spec-checks.md';
// A run follows each file of docs/patterns/ as a rule, through its symlink in .claude/rules/. The
// symlink reads the file from the checkout. So each caller takes main's copy, and a new file with no
// entry fails the tests below (plans/chores/C1146-area-patterns.md).
const rulesIn = (folder: string) =>
  readdirSync(join(root, folder))
    .filter(name => name.endsWith('.md'))
    .sort()
    .map(name => `${folder}/${name}`);
const PATTERN_FILES = rulesIn('docs/patterns');
const imports = () => importsOf(readFileSync(join(root, 'CLAUDE.md'), 'utf8'));
// claude-code-action restores AGENTS.md from the base branch, so no run-claude caller names it (#1250).
const callerImports = () => imports().filter(file => file !== 'AGENTS.md');
const mainFiles = () => [
  ...imports(),
  ...PATTERN_FILES,
  ARCHITECTURE,
  MARKETPLACE,
  REVIEW_WORKFLOW,
];

// Callers name our actions by repo, pinned to a full SHA of a main commit (actions-pin-update.yml
// moves the pins): see .github/actions/load-agent-files/action.yml.
const OWN_PIN =
  /^henetiriki\/kinscape\/\.github\/actions\/[\w-]+@[0-9a-f]{40}$/;
// The action a `uses:` names when it pins one of ours that way; any other ref as it is.
const own = (uses = '') => (OWN_PIN.test(uses) ? uses.split('@')[0] : uses);

// Only the review and the unblock refresh call it themselves; claude-run.yml reaches it through
// run-claude, and so does every workflow that calls claude-run.yml.
const ACTION = 'henetiriki/kinscape/.github/actions/load-agent-files';
const CALLERS = ['claude-code-review.yml', 'claude-unblock.yml'];
const RUN_CLAUDE_CALLERS = ['claude-run.yml'];
const action = () =>
  readFileSync(
    join(root, '.github/actions/load-agent-files/action.yml'),
    'utf8'
  );

describe('the load-agent-files action', () => {
  // A review that got settings.json would run with the build agent's tools. The step after the
  // action must read the file the action wrote, or Claude runs without them. (The run-claude
  // action does the same for claude-run.yml: see its tests below.)
  it('is given the settings file the review needs: review-settings.json', () => {
    const workflow = read('claude-code-review.yml');

    expect(workflow.split('\n').map(line => line.trim())).toContain(
      'settings: review-settings.json'
    );
    expect(existsSync(join(root, '.github/agent/review-settings.json'))).toBe(
      true
    );
    expect(workflow, 'the settings Claude reads').toContain(
      'settings: ${{ runner.temp }}/agent/review-settings.json'
    );
    expect(workflow, 'the system prompt Claude reads').toContain(
      '--append-system-prompt-file ${{ runner.temp }}/agent/system.md'
    );
  });

  // GitHub doesn't enforce `required` on a composite action's inputs. A caller that predates this
  // input calls the action without it, so it falls back to settings.json.
  it('defaults the settings file, for a caller that predates the input', () => {
    const { inputs } = parse(action()) as {
      inputs: { settings: { default?: string } };
    };

    expect(inputs.settings.default).toBe('settings.json');
  });

  // Only the review names files outside .github/agent/: no other workflow step names any. The
  // run-claude action gives its caller's value to the loader. That value is empty unless the caller sets it.
  it('loads no main files unless told to', () => {
    const { inputs } = parse(action()) as {
      inputs: { main_files: { default?: string } };
    };
    const loaders = readdirSync(join(root, '.github/workflows'))
      .filter(
        file => file.endsWith('.yml') && file !== 'claude-code-review.yml'
      )
      .flatMap(file =>
        Object.values(
          (parse(read(file)) as { jobs: Record<string, { steps?: Step[] }> })
            .jobs
        ).flatMap(job => job.steps ?? [])
      )
      .filter(step => step.uses?.includes('load-agent-files'));

    expect(inputs.main_files.default).toBe('');
    expect(loaders.length).toBeGreaterThan(0);
    for (const loader of loaders) {
      expect(loader.with).not.toHaveProperty('main_files');
    }
  });

  // review.md is the process, review-code.md what to look for (plans/chores/C644-review-code-rules.md).
  it('is told by the review to load review.md, then review-code.md', () => {
    expect(read('claude-code-review.yml')).toMatch(
      /^[ \t]*files: review\.md review-code\.md$/m
    );
  });

  // The rule groups of #644: the review drops one only by this test failing.
  it.each([
    'Rules',
    'Code smells (not style)',
    'Placement',
    'Pattern table',
    'New surface',
    'Test quality',
    'Decision reversal',
    'Stale facts',
    'Scale',
    'Workflows',
  ])('gives the review the rule group "%s"', heading => {
    const [, ...rules] = section(agent('review-code.md'), heading).split('\n');

    expect(rules.join('').trim(), `"## ${heading}" has no rules`).not.toBe('');
  });

  // The groups that review-code.md points to: the rules live in the doc, so deleting them there
  // must fail here. The review reads main's copy of both docs (the main files below).
  // Each row: the group in review-code.md, the doc, the section heading there and its anchor.
  it.each([
    [
      'Code smells (not style)',
      '.claude/rules/topics/code.md',
      'Code smells',
      'code-smells',
    ],
    ['Placement', 'docs/architecture.md', 'Where does X go', 'where-does-x-go'],
    ['Pattern table', 'docs/architecture.md', 'Patterns', 'patterns'],
    [
      'Test quality',
      '.claude/rules/topics/tests.md',
      'Test quality',
      'test-quality',
    ],
    ['Scale', '.claude/rules/topics/code.md', 'Scale', 'scale'],
    ['Workflows', '.claude/rules/topics/security.md', 'Workflows', 'workflows'],
  ])(
    'points the group "%s" to rules in %s',
    (heading, file, docSection, anchor) => {
      const doc = readFileSync(join(root, file), 'utf8');
      const rules = ruleLines(section(doc, docSection));
      const group = section(agent('review-code.md'), heading);

      expect(group, `"## ${heading}" links the doc`).toContain(
        `(../../${file}#${anchor})`
      );
      expect(
        rules.length,
        `${file} "## ${docSection}" has rules`
      ).toBeGreaterThan(0);
    }
  );

  // The script reads the repo from GH_REPO; a fork's repo would load the fork's `main`.
  it("takes the repo from this run's repository", () => {
    expect(action()).toContain('GH_REPO: ${{ github.repository }}');
  });

  // The tests run only the first step's script, so a second step would go untested.
  it('has one step, and it runs a script', () => {
    const { runs } = parse(action()) as { runs: { steps: { run?: string }[] } };

    expect(runs.steps, 'steps').toHaveLength(1);
    expect(runs.steps[0].run, 'the step has a run:').toBeTypeOf('string');
  });

  it.each(CALLERS)('is used from a pinned main commit, once, by %s', file => {
    const uses = [
      ...read(file).matchAll(
        /^[ \t]*(?:-\s+)?uses:\s*(\S*load-agent-files\S*)/gm
      ),
    ].map(match => own(match[1]));

    expect(uses, `${file} needs one "uses: ${ACTION}@<SHA>" step`).toEqual([
      ACTION,
    ]);
  });

  it.each([...RUN_CLAUDE_CALLERS, ...CALLERS])(
    'is the only place %s loads the agent files',
    file => {
      expect(
        read(file),
        `${file} should call the action, not download .github/agent/ itself`
      ).not.toContain('contents/.github/agent');
    }
  );
});

// .gitattributes collapses the generated design files in the PR diff. The review skips their
// content, and reports a commit by anyone but the render workflow that changes them.
describe('the generated design files in review.md', () => {
  it('has the review skip them and report a change that the render workflow did not make', () => {
    const review = agent('review.md');

    expect(review).toContain(
      'Skip the content of `design/source/*.html`, `design/*.jpg` and `design/cards/*.png`.'
    );
    expect(review).toContain(
      'The workflow [Design: Render snapshots](../../design/CANVAS.md#making-the-snapshots-and-jpgs) writes them.'
    );
    expect(review).toContain(
      'If a deleted snapshot or JPG has a board in `design/canvas/project/canvas.json` on the PR head, report one finding.'
    );
    expect(review).toContain(
      'If a deleted card image has a card in `CARDS` on the PR head, report one finding.'
    );
    expect(review).toContain(
      'Report no finding for any other commit that only [deletes them](../../design/CANVAS.md#who-deletes-a-generated-file).'
    );
    expect(review).toContain(
      'If another non-merge commit whose message is not `chore: export and render design snapshots` changes them, report one finding.'
    );
  });

  it('names the workflow and the commit message that design-agent-shots.yml has', () => {
    const workflow = read('design-agent-shots.yml');

    expect(workflow).toContain("name: 'Design: Render snapshots'");
    expect(workflow).toContain(
      "git commit -m 'chore: export and render design snapshots'"
    );
  });
});

// The run-summary action writes the result section of every Claude run page. Like load-agent-files,
// callers pin it to a main commit, so a branch can't change the script that reports on it.
const SUMMARY_ACTION = 'henetiriki/kinscape/.github/actions/run-summary';

describe('the run-summary action', () => {
  it.each(['claude-run.yml', 'claude-code-review.yml'])(
    'is used from a pinned main commit, once, by %s',
    file => {
      const uses = [
        ...read(file).matchAll(/^[ \t]*(?:-\s+)?uses:\s*(\S*run-summary\S*)/gm),
      ].map(match => own(match[1]));

      expect(
        uses,
        `${file} needs one "uses: ${SUMMARY_ACTION}@<SHA>" step`
      ).toEqual([SUMMARY_ACTION]);
    }
  );
});

// The run-claude action holds the steps of every run in claude-run.yml. It loads the settings
// file Claude then reads, so a wrong one would run a build with another agent's tools.
const RUN_CLAUDE = 'henetiriki/kinscape/.github/actions/run-claude';

const runClaudeSteps = () =>
  (
    parse(
      readFileSync(join(root, '.github/actions/run-claude/action.yml'), 'utf8')
    ) as { runs: { steps: Step[] } }
  ).runs.steps;

// The steps of the shared runner's `run` job (claude-run.yml), and one of them by name.
const runnerSteps = () =>
  (
    parse(read('claude-run.yml')) as {
      jobs: Record<string, { steps?: Step[] }>;
    }
  ).jobs.run.steps ?? [];
const runnerStep = (name: string) =>
  runnerSteps().find(step => step.name === name);

const reviewSteps = () =>
  Object.values(
    (
      parse(read('claude-code-review.yml')) as {
        jobs: Record<string, { steps?: Step[] }>;
      }
    ).jobs
  ).flatMap(job => job.steps ?? []);
const refreshSteps = () =>
  (
    parse(read('claude-unblock.yml')) as {
      jobs: Record<string, { steps?: Step[] }>;
    }
  ).jobs.refresh.steps ?? [];
const keepFile = join(root, '.github/actions/keep-claude-output/action.yml');
const keepAction = () =>
  parse(readFileSync(keepFile, 'utf8')) as {
    inputs: Record<string, { default?: string; required?: boolean }>;
    runs: { steps: Step[] };
  };
const keepSteps = () => keepAction().runs.steps;
const stepUsing = (name: string) =>
  runClaudeSteps().find(step => step.uses?.startsWith(`${name}@`));
// Every ref a file pins `name` at, e.g. the commit SHA after `anthropics/claude-code-action@`.
const pins = (text: string, name: string) =>
  [...text.matchAll(new RegExp(`uses:\\s*${name}@(\\S+)`, 'g'))].map(
    match => match[1]
  );

describe('the run-claude action', () => {
  it('loads the agent files from a pinned main commit, with settings.json', () => {
    const loader = stepUsing(ACTION);

    expect(own(loader?.uses)).toBe(ACTION);
    expect(loader?.with).toMatchObject({
      files: '${{ inputs.files }}',
      settings: 'settings.json',
    });
    expect(existsSync(join(root, '.github/agent/settings.json'))).toBe(true);
  });

  it('has Claude read the settings and system prompt it loaded', () => {
    const claude = stepUsing('anthropics/claude-code-action')?.with;

    expect(claude?.settings).toBe('${{ runner.temp }}/agent/settings.json');
    expect(claude?.claude_args).toContain(
      '--append-system-prompt-file ${{ runner.temp }}/agent/system.md'
    );
  });

  // The bot's name and id are repo variables (scripts/setup-github.sh), not literals in the action.
  it('runs Claude as the bot its callers name', () => {
    expect(stepUsing('anthropics/claude-code-action')?.with).toMatchObject({
      bot_id: '${{ inputs.bot_id }}',
      bot_name: '${{ inputs.bot_login }}',
    });
  });

  // Only the team's comments reach the prompt: the write collaborators (a repo variable), the
  // bot for its own earlier replies, and the reviewer (github-actions) for its findings. The
  // triggering comment arrives separately.
  it('reads comments by the team, the bot and the reviewer only', () => {
    expect(
      stepUsing('anthropics/claude-code-action')?.with
        ?.include_comments_by_actor
    ).toBe(
      '${{ inputs.team_logins }},${{ inputs.bot_login }},github-actions[bot]'
    );
  });

  // An empty input would replace claude-code-action's default bot, or leave Claude only its own
  // comments, so the action stops first.
  describe('the repo variables check', () => {
    const check = runClaudeSteps()[0];
    const all = { BOT_ID: '1', BOT_LOGIN: 'a-bot', TEAM_LOGINS: 'a,b' };
    const runCheck = (env: Record<string, string>) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
      spawnSync('bash', ['-c', check.run ?? ''], {
        encoding: 'utf8',
        env: { ...process.env, ...env },
      });

    it('comes first and reads the variable inputs', () => {
      expect(check.name).toBe('Check the repo variables');
      expect(check.env).toEqual({
        BOT_ID: '${{ inputs.bot_id }}',
        BOT_LOGIN: '${{ inputs.bot_login }}',
        TEAM_LOGINS: '${{ inputs.team_logins }}',
      });
    });

    it('passes when all are set', () => {
      expect(runCheck(all)).toMatchObject({ status: 0, stdout: '' });
    });

    it.each([
      ['no login', { ...all, BOT_LOGIN: '' }],
      ['no id', { ...all, BOT_ID: '' }],
      ['no team', { ...all, TEAM_LOGINS: '' }],
    ])('stops with %s, naming the variables', (_name, env) => {
      const { status, stdout } = runCheck(env);

      expect(status).toBe(1);
      expect(stdout).toMatch(
        /KINSCAPE_BOT_LOGIN, KINSCAPE_BOT_ID and KINSCAPE_TEAM_LOGINS/
      );
    });
  });

  it.each(RUN_CLAUDE_CALLERS)('passes the repo variables to it in %s', file => {
    expect(read(file)).toContain('bot_login: ${{ vars.KINSCAPE_BOT_LOGIN }}');
    expect(read(file)).toContain('bot_id: ${{ vars.KINSCAPE_BOT_ID }}');
    expect(read(file)).toContain(
      'team_logins: ${{ vars.KINSCAPE_TEAM_LOGINS }}'
    );
  });

  it.each(RUN_CLAUDE_CALLERS)(
    'is used from a pinned main commit, once, by %s',
    file => {
      const uses = [
        ...read(file).matchAll(/^[ \t]*(?:-\s+)?uses:\s*(\S*run-claude\S*)/gm),
      ].map(match => own(match[1]));

      expect(
        uses,
        `${file} needs one "uses: ${RUN_CLAUDE}@<SHA>" step`
      ).toEqual([RUN_CLAUDE]);
    }
  );

  // The action is the one place the model call lives; a pin left in a caller would be a second.
  it.each(RUN_CLAUDE_CALLERS)(
    'leaves the model call and upload to it in %s',
    file => {
      for (const name of [
        'anthropics/claude-code-action',
        'actions/upload-artifact',
      ]) {
        expect(pins(read(file), name), `${file} pins ${name}`).toEqual([]);
      }
    }
  );

  // Dependabot's `actions` group takes minor and patch, so a major bump of the pin arrives as
  // two PRs, one per file. This fails until both carry it.
  it('pins claude-code-action to the commit claude-code-review.yml pins', () => {
    const name = 'anthropics/claude-code-action';
    const pin = stepUsing(name)?.uses?.split('@')[1];

    expect(pin ?? '', `the action pins ${name}`).toMatch(/^[0-9a-f]{40}$/);
    expect(pins(read('claude-code-review.yml'), name)).toEqual([pin]);
  });

  // The agent is a GitHub App (scripts/setup-github.sh), and the action refuses a bot actor unless
  // it is listed. Only the review runs with the App as actor, on its own PRs; the other runs have a person.
  it('lists the bot for the review only, where the App is the actor', () => {
    const name = 'anthropics/claude-code-action';
    const using = (steps: Step[]) =>
      steps.find(step => step.uses?.startsWith(`${name}@`));

    expect(using(reviewSteps())?.with?.allowed_bots).toBe(
      '${{ vars.KINSCAPE_BOT_LOGIN }}'
    );
    expect(stepUsing(name)?.with?.allowed_bots).toBeUndefined();
    expect(using(refreshSteps())?.with?.allowed_bots).toBeUndefined();
  });
});

// A caller of claude-run.yml may name files that a run takes from main, not from the PR branch
// (plans/chores/C681-rule-files-from-main.md).
describe('the main_files input of the run-claude action', () => {
  const PASS = '${{ inputs.main_files }}';
  const COPY = "Put main's rule files in the checkout";
  const FILES = 'AGENTS.md docs/writing.md';

  type Inputs = Record<string, { default?: string; type?: string }>;

  it('is empty by default, in the action and in claude-run.yml', () => {
    const { inputs } = parse(
      readFileSync(join(root, '.github/actions/run-claude/action.yml'), 'utf8')
    ) as { inputs: Inputs };
    const { on } = parse(read('claude-run.yml')) as {
      on: { workflow_call: { inputs: Inputs } };
    };

    expect(inputs.main_files.default).toBe('');
    expect(on.workflow_call.inputs.main_files).toMatchObject({
      default: '',
      type: 'string',
    });
  });

  it('goes from claude-run.yml through run-claude to the loader', () => {
    const runner = parse(read('claude-run.yml')) as {
      jobs: { run: { steps: Step[] } };
    };
    const call = runner.jobs.run.steps.find(step =>
      step.uses?.includes('actions/run-claude@')
    );

    expect(call?.with).toMatchObject({ main_files: PASS });
    expect(stepUsing(ACTION)?.with).toMatchObject({ main_files: PASS });
  });

  describe('the copy step', () => {
    const steps = () => runClaudeSteps();
    const copy = () => steps().find(step => step.name === COPY);
    const git = (dir: string, ...args: string[]) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
      spawnSync('git', args, {
        cwd: dir,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_AUTHOR_EMAIL: 'a@example.test',
          GIT_AUTHOR_NAME: 'A',
          GIT_COMMITTER_EMAIL: 'a@example.test',
          GIT_COMMITTER_NAME: 'A',
        },
      });
    // The step wrote main's docs/writing.md, and `git add -A` stages nothing.
    const expectCopiedAndUnstaged = (repo: string, dir: string) => {
      expect(readFileSync(join(repo, 'docs/writing.md'), 'utf8')).toBe('new\n');
      git(repo, 'add', '-A');
      expect(git(repo, 'diff', '--cached', '--name-only').stdout).toBe('');
      rmSync(dir, { force: true, recursive: true });
    };
    // Every CLAUDE.md import but docs/writing.md, which the checkout below changes on main.
    const otherImports = () =>
      imports().filter(file => file !== 'docs/writing.md');
    // A checkout of a PR branch, cut before main changed docs/writing.md, and main's text on the runner.
    const checkout = () => {
      const dir = mkdtempSync(join(tmpdir(), 'main-files-'));
      const repo = join(dir, 'repo');

      mkdirSync(repo);
      git(repo, 'init', '-q', '-b', 'main');
      for (const file of [...otherImports(), ...PATTERN_FILES]) {
        writeUnder(repo, file, 'rules\n');
        writeUnder(join(dir, 'agent/main'), file, 'rules\n');
      }
      writeUnder(repo, 'docs/writing.md', 'old\n');
      git(repo, 'add', '-A');
      git(repo, 'commit', '-q', '-m', 'cut');
      git(repo, 'branch', 'pr');
      writeUnder(repo, 'docs/writing.md', 'new\n');
      git(repo, 'commit', '-q', '-am', 'main changes a rule');
      git(repo, 'checkout', '-q', 'pr');
      writeUnder(join(dir, 'agent/main'), 'docs/writing.md', 'new\n');

      return { dir, repo };
    };
    const runStep = (repo: string, dir: string, files = FILES) =>
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
      spawnSync('bash', ['-e', '-c', copy()?.run ?? ''], {
        cwd: repo,
        encoding: 'utf8',
        env: { ...process.env, MAIN_FILES: files, RUNNER_TEMP: dir },
      });

    it('runs before Claude, if a caller sets files, and reads them from its env', () => {
      const names = steps().map(step => step.name);

      expect(names.indexOf(COPY)).toBeGreaterThan(-1);
      expect(names.indexOf(COPY)).toBeLessThan(
        steps().findIndex(step => step.uses?.includes('claude-code-action'))
      );
      expect(copy()?.if).toBe("inputs.main_files != ''");
      expect(copy()?.env).toEqual({ MAIN_FILES: PASS });
    });

    it('logs the file that differs from the branch, and git add stages nothing', () => {
      const { dir, repo } = checkout();
      const result = runStep(repo, dir);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('M docs/writing.md');
      expect(result.stdout).not.toContain('AGENTS.md');
      expectCopiedAndUnstaged(repo, dir);
    });

    // A file that main lacks has no rule text to trust, so the checkout loses it, and `git add -A`
    // stages no deletion. A file that no one has needs no work.
    it('deletes a file that main does not have, and git add stages no deletion', () => {
      const { dir, repo } = checkout();

      writeUnder(repo, 'docs/patterns/x.md', 'pr only\n');
      git(repo, 'add', '-A');
      git(repo, 'commit', '-q', '-m', 'the pr adds a rule file');

      const result = runStep(
        repo,
        dir,
        'docs/writing.md docs/patterns/x.md docs/never.md'
      );

      expect(result.status).toBe(0);
      expect(existsSync(join(repo, 'docs/patterns/x.md'))).toBe(false);
      expectCopiedAndUnstaged(repo, dir);
    });

    // resolve-conflict.md merges main into the branch. A copy that the branch does not track would
    // stop that merge, and `git add -A` would stage it, so the step excludes it.
    it('lets git merge main over a copy that the branch does not track', () => {
      const { dir, repo } = checkout();

      git(repo, 'checkout', '-q', 'main');
      writeUnder(repo, 'docs/patterns/y.md', 'main\n');
      git(repo, 'add', '-A');
      git(repo, 'commit', '-q', '-m', 'main adds a rule file');
      git(repo, 'checkout', '-q', 'pr');
      writeUnder(dir, 'agent/main/docs/patterns/y.md', 'main\n');

      expect(runStep(repo, dir, 'docs/patterns/y.md').status).toBe(0);
      git(repo, 'add', '-A');
      expect(git(repo, 'diff', '--cached', '--name-only').stdout).toBe('');
      expect(git(repo, 'merge', '--no-commit', '--no-ff', 'main').status).toBe(
        0
      );
      rmSync(dir, { force: true, recursive: true });
    });

    it('makes the folder of a file that main has and the branch lacks', () => {
      const { dir, repo } = checkout();

      writeUnder(dir, 'agent/main/docs/patterns/y.md', 'main\n');

      expect(runStep(repo, dir, 'docs/patterns/y.md').status).toBe(0);
      expect(readFileSync(join(repo, 'docs/patterns/y.md'), 'utf8')).toBe(
        'main\n'
      );
      rmSync(dir, { force: true, recursive: true });
    });

    // The merge of main (resolve-conflict.md) stops on a marked, changed file, so the agent clears
    // the marks and restores the files first.
    it('stops git merge until resolve-conflict.md restores the files', () => {
      const { dir, repo } = checkout();
      const prompt = agent('resolve-conflict.md');
      const merge = () => git(repo, 'merge', '--no-commit', '--no-ff', 'main');

      runStep(repo, dir);
      expect(merge().status).not.toBe(0);

      expect(prompt).toContain('git ls-files -v');
      expect(prompt).toContain('git update-index --no-skip-worktree -- <file>');
      expect(prompt).toContain('git checkout -- <file>');
      expect(prompt.indexOf('git checkout -- <file>')).toBeLessThan(
        prompt.indexOf('git merge --no-commit')
      );
      for (const file of FILES.split(' ')) {
        git(repo, 'update-index', '--no-skip-worktree', '--', file);
        git(repo, 'checkout', '--', file);
      }
      expect(merge().status).toBe(0);
      rmSync(dir, { force: true, recursive: true });
    });

    // claude-code-action restores AGENTS.md from the base branch, and stages it. If the restore
    // fails, the checkout keeps the PR head's copy. A respond run gets no main_files, because tag
    // mode fetches the PR branch after the copy step. So the SessionStart hook writes main's copy
    // of each CLAUDE.md import, resets the index to the branch's copy and marks each file. See D1 of
    // plans/bugs/B1250-restore-agents-md.md (the hook restores AGENTS.md) and D1 of
    // plans/chores/C1314-rule-topic-files.md (the hook restores each import).
    describe('the SessionStart hook of settings.json', () => {
      // Each CLAUDE.md import, then each pattern file: a run follows both as rules.
      const RESTORED = [...imports(), ...PATTERN_FILES];
      const HOOK_FILES = RESTORED.join(' ');
      // Like run-claude's copy step, the hook marks only the files that the branch tracks. It excludes
      // the others from `git add -A`. A branch cut before an import existed lacks that file.
      // A build's copy step marks the pattern files first, so the checkout ignores those marks.
      // First the action's restore of .claude/ and CLAUDE.md: mark the tracked copies and exclude the
      // others, so git shows no change.
      const HOOK = `git ls-files -z -- .claude CLAUDE.md | xargs -0 git update-index --skip-worktree -- && mkdir -p "$(dirname "$(git rev-parse --git-path info/exclude)")" && git ls-files -o -- .claude | sed 's#^#/#' >> "$(git rev-parse --git-path info/exclude)" && git checkout --ignore-skip-worktree-bits refs/remotes/origin/main -- ${HOOK_FILES} && git reset -q -- ${HOOK_FILES} && git ls-files -z -- ${HOOK_FILES} | xargs -0 git update-index --skip-worktree -- && for f in ${HOOK_FILES} ; do git ls-files --error-unmatch -- "$f" > /dev/null 2>&1 || echo "/$f" >> "$(git rev-parse --git-path info/exclude)"; done`;
      const entries = () =>
        (
          JSON.parse(agent('settings.json')) as {
            hooks: {
              SessionStart?: {
                hooks: { command: string; type: string }[];
                matcher?: string;
              }[];
            };
          }
        ).hooks.SessionStart ?? [];
      const mainText = (file: string) => `main ${file}\n`;
      const branchText = (file: string) => `branch ${file}\n`;
      const textOf = (repo: string, file: string) =>
        readFileSync(join(repo, file), 'utf8');
      // Each import has the branch's copy in the index and holds main's text, and the hook marks it.
      const expectRestored = (repo: string) => {
        expect(git(repo, 'diff', '--cached', '--name-only').stdout).toBe('');
        for (const file of RESTORED) {
          expect(git(repo, 'ls-files', '-v', file).stdout, file).toMatch(/^S /);
          expect(textOf(repo, file), file).toBe(mainText(file));
        }
      };
      // The agent adds other.md and commits. Returns the files of its commit.
      const agentCommit = (repo: string) => {
        writeFileSync(join(repo, 'other.md'), 'two\n');
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'agent work');

        const { stdout } = git(
          repo,
          'show',
          '--name-only',
          '--format=',
          'HEAD'
        );

        rmSync(repo, { force: true, recursive: true });

        return stdout;
      };
      // A PR branch whose imports differ from main's, with main's ref where the action reads it.
      const branch = () => {
        const repo = mkdtempSync(join(tmpdir(), 'session-start-'));

        git(repo, 'init', '-q', '-b', 'main');
        for (const file of RESTORED) {
          writeUnder(repo, file, mainText(file));
        }
        writeFileSync(join(repo, 'other.md'), 'one\n');
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'cut');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'main');
        git(repo, 'checkout', '-q', '-b', 'pr');
        for (const file of RESTORED) {
          writeUnder(repo, file, branchText(file));
        }
        git(repo, 'commit', '-q', '-am', 'the branch edits the imports');

        return repo;
      };
      // The same branch, after the action restored main's AGENTS.md and staged it.
      const restored = () => {
        const repo = branch();

        git(repo, 'checkout', '-q', 'main', '--', 'AGENTS.md');

        return repo;
      };
      const runHook = (repo: string) =>
        // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
        spawnSync('bash', ['-e', '-c', entries()[0]?.hooks[0]?.command ?? ''], {
          cwd: repo,
          encoding: 'utf8',
        });

      it('runs its commands once, when Claude starts', () => {
        expect(entries()).toHaveLength(1);
        expect(entries()[0].matcher).toBe('startup');
        expect(entries()[0].hooks).toEqual([
          { command: HOOK, type: 'command' },
        ]);
      });

      // An import that the hook lacks keeps the PR branch's text in a respond run.
      it('restores each file that CLAUDE.md imports, in each of its commands', () => {
        const command = entries()[0]?.hooks[0]?.command ?? '';

        for (const part of command
          .split(' && ')
          .filter(part => part.includes('AGENTS.md'))) {
          expect(missingImports(imports(), part), part).toEqual([]);
        }
      });

      it('names the file that a broken copy of the hook list lacks', () => {
        const broken = HOOK_FILES.split(' ')
          .filter(file => file !== 'AGENTS.md')
          .join(' ');

        expect(missingImports(imports(), broken)).toEqual(['AGENTS.md']);
      });

      it('leaves the index with the branch copy and the file marked', () => {
        const repo = restored();

        expect(git(repo, 'diff', '--cached', '--name-only').stdout).toBe(
          'AGENTS.md\n'
        );
        expect(runHook(repo).status).toBe(0);
        expectRestored(repo);
        rmSync(repo, { force: true, recursive: true });
      });

      // The action can fail to restore, or a later pin can drop the restore: the run must still read main's copy.
      it("writes main's copy if the action did not restore it, and keeps the branch copy in the index", () => {
        const repo = branch();

        expect(runHook(repo).status).toBe(0);
        expectRestored(repo);
        for (const file of RESTORED) {
          expect(git(repo, 'show', `HEAD:${file}`).stdout, file).toBe(
            branchText(file)
          );
        }
        rmSync(repo, { force: true, recursive: true });
      });

      it('leaves the file as it is if main has no ref in the checkout', () => {
        const repo = branch();

        git(repo, 'update-ref', '-d', 'refs/remotes/origin/main');
        expect(runHook(repo).status).not.toBe(0);
        for (const file of RESTORED) {
          expect(textOf(repo, file), file).toBe(branchText(file));
        }
        rmSync(repo, { force: true, recursive: true });
      });

      // The failure of #1250: the copy step with the build's list, then the action's restore, gives main's text.
      it("gives main's AGENTS.md after the copy step with the build list and the restore", () => {
        const { dir, repo } = checkout();

        for (const file of otherImports()) {
          writeFileSync(join(repo, file), 'branch rules\n');
        }
        git(repo, 'commit', '-q', '-am', 'the branch edits the imports');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'main');

        expect(
          runStep(repo, dir, [...callerImports(), ...PATTERN_FILES].join(' '))
            .status
        ).toBe(0);
        rmSync(join(repo, 'AGENTS.md'));
        git(repo, 'checkout', 'refs/remotes/origin/main', '--', 'AGENTS.md');
        expect(runHook(repo).status).toBe(0);
        expect(git(repo, 'diff', '--cached', '--name-only').stdout).toBe('');
        for (const file of RESTORED) {
          expect(textOf(repo, file), file).toBe(
            file === 'docs/writing.md' ? 'new\n' : 'rules\n'
          );
          expect(git(repo, 'ls-files', '-v', file).stdout, file).toMatch(/^S /);
        }
        rmSync(dir, { force: true, recursive: true });
      });

      // An open PR cut before an import existed: the hook still marks the tracked files, and the
      // untracked copies are not in the agent's commit.
      it('marks the tracked imports and excludes the others on a branch that lacks some', () => {
        const repo = mkdtempSync(join(tmpdir(), 'session-start-old-'));
        const old = ['AGENTS.md'];

        git(repo, 'init', '-q', '-b', 'main');
        for (const file of old) {
          writeUnder(repo, file, branchText(file));
        }
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'old cut');
        git(repo, 'checkout', '-q', '-b', 'pr');
        git(repo, 'checkout', '-q', 'main');
        for (const file of RESTORED) {
          writeUnder(repo, file, mainText(file));
        }
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'main adds the topic files');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'main');
        git(repo, 'checkout', '-q', 'pr');

        expect(runHook(repo).status).toBe(0);
        for (const file of RESTORED) {
          expect(textOf(repo, file), file).toBe(mainText(file));
        }
        for (const file of old) {
          expect(git(repo, 'ls-files', '-v', file).stdout, file).toMatch(/^S /);
        }
        expect(agentCommit(repo)).toBe('other.md\n');
      });

      it('keeps AGENTS.md out of the commit', () => {
        const repo = restored();

        runHook(repo);
        expect(agentCommit(repo)).toBe('other.md\n');
      });

      // claude-code-action restores .claude/, CLAUDE.md and AGENTS.md from the PR base and leaves git
      // showing the change. On a PR cut before main changed a topic file, the hook must keep those
      // copies out of the agent's commit, and the merge of resolve-conflict.md must still pass.
      it("keeps the action's restore of .claude/ out of the commit and out of the merge's way", () => {
        const repo = mkdtempSync(join(tmpdir(), 'session-start-restore-'));
        const config = ['.claude', 'CLAUDE.md', 'AGENTS.md'];

        git(repo, 'init', '-q', '-b', 'main');
        for (const file of RESTORED) {
          writeUnder(repo, file, mainText(file));
        }
        writeUnder(repo, 'CLAUDE.md', 'old\n');
        writeUnder(repo, '.claude/rules/topics/tests.md', 'old\n');
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'cut');
        git(repo, 'branch', 'pr');
        writeUnder(repo, 'CLAUDE.md', 'new\n');
        writeUnder(repo, '.claude/rules/topics/tests.md', 'new\n');
        writeUnder(repo, '.claude/rules/topics/scope.md', 'new\n');
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'main changes the rules');
        git(repo, 'update-ref', 'refs/remotes/origin/main', 'main');
        git(repo, 'checkout', '-q', 'pr');
        // The action's restore: delete .claude/, check out the base's copies, then unstage them.
        rmSync(join(repo, '.claude'), { force: true, recursive: true });
        git(repo, 'checkout', '-q', 'main', '--', ...config);
        git(repo, 'reset', '-q', '--', ...config);

        expect(runHook(repo).status).toBe(0);
        writeFileSync(join(repo, 'other.md'), 'two\n');
        git(repo, 'add', '-A');
        expect(git(repo, 'diff', '--cached', '--name-only').stdout).toBe(
          'other.md\n'
        );
        git(repo, 'commit', '-q', '-m', 'agent work');
        for (const line of git(repo, 'ls-files', '-v').stdout.split('\n')) {
          if (!line.startsWith('S ')) continue;
          git(repo, 'update-index', '--no-skip-worktree', '--', line.slice(2));
          git(repo, 'checkout', '--', line.slice(2));
        }
        expect(
          git(repo, 'merge', '--no-commit', '--no-ff', 'main').status
        ).toBe(0);
        rmSync(repo, { force: true, recursive: true });
      });

      it('lets the merge of resolve-conflict.md pass', () => {
        const repo = restored();

        git(repo, 'branch', '-f', 'other', 'main');
        git(repo, 'checkout', '-q', 'other');
        writeFileSync(join(repo, 'new.md'), 'x\n');
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', 'main moves');
        git(repo, 'checkout', '-q', 'pr');
        git(repo, 'checkout', '-q', 'main', '--', 'AGENTS.md');
        expect(runHook(repo).status).toBe(0);
        for (const file of RESTORED) {
          git(repo, 'update-index', '--no-skip-worktree', '--', file);
          git(repo, 'checkout', '--', file);
        }
        expect(
          git(repo, 'merge', '--no-commit', '--no-ff', 'other').status
        ).toBe(0);
        rmSync(repo, { force: true, recursive: true });
      });
    });
  });

  // These callers check out a PR branch. A plan run checks out main.
  // A respond run sets no files, because tag mode fetches the PR branch after the copy: the SessionStart
  // hook above restores main's imports instead.
  describe('the callers', () => {
    const given = (file: string) =>
      Object.values(jobsOf(file))
        .filter(callsRunner)
        .map(job => job.with?.main_files);

    it.each(['claude-fix-review.yml', 'claude-resolve-conflict.yml'])(
      '%s names the files CLAUDE.md imports and the pattern files',
      file => {
        expect(given(file)).toEqual([
          [...callerImports(), ...PATTERN_FILES].join(' '),
        ]);
      }
    );

    // The reword step of build.md runs the Spec checks, and a build loads that file in no prompt.
    it('claude-build.yml names those files and the Spec checks', () => {
      expect(given('claude-build.yml')).toEqual([
        [...callerImports(), ...PATTERN_FILES, SPEC_CHECKS].join(' '),
      ]);
      expect(existsSync(join(root, SPEC_CHECKS))).toBe(true);
    });

    it.each([
      'claude-build.yml',
      'claude-fix-review.yml',
      'claude-resolve-conflict.yml',
    ])('%s does not name AGENTS.md', file => {
      for (const list of given(file)) {
        expect(String(list).split(' ')).not.toContain('AGENTS.md');
      }
    });

    // A list that lacks an import lets the run read the PR branch's copy of that rule file.
    it.each([
      'claude-build.yml',
      'claude-fix-review.yml',
      'claude-resolve-conflict.yml',
    ])('%s names each import but AGENTS.md', file => {
      for (const list of given(file)) {
        expect(missingImports(imports(), String(list), ['AGENTS.md'])).toEqual(
          []
        );
      }
    });

    it.each(['claude-plan.yml', 'claude-respond.yml'])(
      '%s names none',
      file => {
        expect(given(file)).toEqual([undefined]);
      }
    );
  });
});

// The refresh job of claude-unblock.yml runs Claude on a Spec's text from outside the team
// (plans/chores/C457-spec-refresh.md). It repeats the review's steps instead of calling run-claude, so
// these keep the copies equal and the job on the least it needs.
describe('the refresh job of claude-unblock.yml', () => {
  type Job = {
    concurrency?: string;
    env?: Record<string, string>;
    if?: string;
    needs?: string;
    outputs?: Record<string, string>;
    permissions?: Record<string, string>;
    steps: Step[];
    strategy?: { 'fail-fast'?: boolean; matrix?: { spec?: string } };
  };
  const jobs = () =>
    (parse(read('claude-unblock.yml')) as { jobs: Record<string, Job> }).jobs;
  const refresh = () => jobs().refresh;
  const claude = () =>
    refresh().steps.find(step =>
      step.uses?.startsWith('anthropics/claude-code-action@')
    );

  it('loads shared-ci.md, refresh.md, shared-spec-checks.md and shared-evidence.md with refresh-settings.json, once', () => {
    const loaders = refresh().steps.filter(step =>
      step.uses?.includes('load-agent-files')
    );

    expect(loaders).toHaveLength(1);
    expect(loaders[0].with).toMatchObject({
      files: 'shared-ci.md refresh.md shared-spec-checks.md shared-evidence.md',
      settings: 'refresh-settings.json',
      token: '${{ github.token }}',
    });
    expect(existsSync(join(root, '.github/agent/refresh.md'))).toBe(true);
    expect(existsSync(join(root, '.github/agent/refresh-settings.json'))).toBe(
      true
    );
  });

  it('has Claude read the settings and system prompt it loaded', () => {
    expect(claude()?.with?.settings).toBe(
      '${{ runner.temp }}/agent/refresh-settings.json'
    );
    expect(claude()?.with?.claude_args).toContain(
      '--append-system-prompt-file ${{ runner.temp }}/agent/system.md'
    );
  });

  // #1132 keeps the refresh on Sonnet, but claude-respond.yml gives Opus to a plan PR and to an issue
  // thread.
  it('runs on Sonnet, as an @claude comment on a PR that is not a plan PR does', () => {
    expect(claude()?.with?.claude_args).toMatch(/^--model sonnet /);
  });

  // The workflow's token can't push, and what it edits starts no run; the App token could do both.
  it('runs on main with the workflow token and read access to the code', () => {
    const checkout = refresh().steps.find(step =>
      step.uses?.startsWith('actions/checkout@')
    );

    expect(checkout?.with).toMatchObject({
      'persist-credentials': false,
      ref: 'main',
    });
    expect(claude()?.with?.github_token).toBe('${{ github.token }}');
    expect(refresh().permissions).toEqual({
      contents: 'read',
      issues: 'write',
      'pull-requests': 'read',
    });
    expect(read('claude-unblock.yml')).not.toContain(
      'KINSCAPE_APP_PRIVATE_KEY'
    );
  });

  it('pins claude-code-action to the commit claude-code-review.yml pins', () => {
    expect(
      pins(read('claude-unblock.yml'), 'anthropics/claude-code-action')
    ).toEqual(
      pins(read('claude-code-review.yml'), 'anthropics/claude-code-action')
    );
  });

  it('refreshes each issue the unblock job listed, even after a failure in it', () => {
    const { refresh, unblock } = jobs();

    expect(refresh.needs).toBe('unblock');
    // Not `thread-<n>`: a refresh waits behind a plan run or a reply on the Spec there.
    expect(refresh.concurrency).toBe('refresh-${{ matrix.spec.number }}');
    expect(refresh.if).toContain('!cancelled()');
    expect(refresh.if).toContain("needs.unblock.outputs.unblocked != '[]'");
    expect(refresh.strategy).toMatchObject({
      'fail-fast': false,
      matrix: { spec: '${{ fromJSON(needs.unblock.outputs.unblocked) }}' },
    });
    expect(unblock.outputs).toEqual({
      unblocked: '${{ steps.unblock.outputs.unblocked }}',
    });
    expect(unblock.steps.find(step => step.id === 'unblock')?.run).toContain(
      'agent-unblock.mts'
    );
  });

  // The run says it is an unblock run, so refresh.md has it change no label and start no plan.
  it('says it is an unblock run, and names the Spec and its blockers by number only', () => {
    const prompt = String(claude()?.with?.prompt);

    expect(prompt).toContain('.github/agent/refresh.md');
    expect(prompt).toContain('This is an unblock run');
    expect(prompt).toContain('#${{ matrix.spec.number }}');
    expect(prompt).toContain("join(matrix.spec.blockers, ', #')");
    expect(prompt).not.toMatch(/github\.event\.issue\.(title|body)/);
  });

  it('has the "Unblock run" section hold the no-drift line, then the closing line', () => {
    const section = agent('refresh.md').split('## Unblock run')[1];
    const at = indexIn(section, 'the Unblock run section');
    const closing = at(
      'End the comment with "The plan run checks all of `main` and can find more."'
    );

    expect(at('"No drift from the blockers."')).toBeLessThan(closing);
    expect(section.slice(closing)).toContain('after the Spec-check lines');
  });
});

// A newer job in a group cancels the one that waits, unless the group has `queue: max`.
describe('the thread group', () => {
  it.each([
    ['claude-run.yml', 'run', '${{ inputs.thread }}'],
    ['claude-build.yml', 'approve', '${{ github.event.pull_request.number }}'],
  ])('keeps each waiting job of %s %s in a queue', (file, job, number) => {
    const { jobs } = parse(read(file)) as { jobs: Record<string, Job> };

    expect(jobs[job].concurrency).toEqual({
      group: `thread-${number}`,
      queue: 'max',
    });
  });
});

// The plan run refreshes the Spec first, with the same file (.claude/rules/topics/plans.md#plan-pr-flow).
describe('the plan run', () => {
  it('loads refresh.md and tells Claude this is a plan run', () => {
    const plan = read('claude-plan.yml');

    expect(plan).toMatch(
      /^[ \t]*agent_files: shared-ci\.md refresh\.md shared-spec-checks\.md shared-evidence\.md$/m
    );
    expect(plan).toContain(
      'First refresh it as .github/agent/refresh.md says; this is a plan run.'
    );
    expect(plan).toContain('dependencies/blocked_by');
  });

  it('has the "Plan run" section draft the whole plan, then post one comment', () => {
    const section = agent('refresh.md').split('## Plan run')[1];
    const at = indexIn(section, 'the Plan run section');
    const draft = at('1. Run `npm run plan:new`, and draft every section');
    const past = at('Draft past each drift item with its recommended option');
    const gaps = at('Add each gap that the draft finds as a drift item');
    const next = at(
      'If no drift item is Blocking, and each item has a recommended option, continue the plan run'
    );
    const push = at('push nothing and open no plan PR');
    const post = at(
      'Post all drift in the one comment of refresh step 5, after the draft'
    );

    expect([draft, past, gaps, next, push, post]).toEqual(
      [draft, past, gaps, next, push, post].sort((a, b) => a - b)
    );
    // A run that continues posts its drift once, in the plan comment.
    expect(section.match(/Post all drift/g)).toHaveLength(1);
    expect(section).toContain(
      'If a drift item is Blocking or has no recommended option, push nothing'
    );
    expect(section).toContain(
      "Write each drift item in the plan's `## Decisions` as an open decision, with its D number."
    );
    expect(section).toContain('Open the draft plan PR.');
    expect(section).toContain(
      "Number the plan's own decisions after the highest drift item."
    );
    expect(section).toContain(
      'Its `Open decisions:` line names each drift item. Write no closing line.'
    );
    expect(section).not.toContain('changes no status label');
    expect(section).toContain(
      'start it with "If D<k> is the recommended option"'
    );
    expect(section).toContain(
      'A value that Behaviour or Acceptance checks leave open'
    );
    expect(section).toContain('is a plan choice');
    expect(section).toContain('With no drift, continue with the plan.');
    expect(section).not.toContain('open no branch');
    expect(section).not.toContain('Delete the local branch');
  });

  it('ends the comment of a plan run that stops with the closing line, after the Spec-check lines', () => {
    const section = agent('refresh.md').split('## Plan run')[1];
    const stop = section.indexOf(
      'If a drift item is Blocking or has no recommended option, push nothing and open no plan PR. Post all drift in the one comment of refresh step 5, after the draft. End the comment with the line `Drafted the whole plan, with the recommended option of D<k> to D<m>. The run pushed nothing.`'
    );

    expect(stop).toBeGreaterThan(-1);
    expect(section.slice(stop)).toContain('after the Spec-check lines');
    expect(section.slice(0, stop)).not.toContain('The run pushed nothing.');
  });

  it('has stale-facts send a plan run with drift to refresh.md, and keep the stop', () => {
    const scope = readFileSync(
      join(root, '.claude/rules/topics/scope.md'),
      'utf8'
    );

    expect(scope).toContain(
      'If a check fails, do these steps:\n\n- If a Bug does not reproduce, stop.\n- If the refresh finds drift on a plan run, follow [`refresh.md` › _Plan run_](../../../.github/agent/refresh.md#plan-run). A plan run with drift that does not stop changes no status label.\n- In each other case, stop.\n'
    );
  });

  it('has the too-big rule name only the line cap, and give a size decision for it', () => {
    const scope = readFileSync(
      join(root, '.claude/rules/topics/scope.md'),
      'utf8'
    );
    const rule = scope.split('<a id="too-big"></a>')[1].split('<a id=')[0];

    expect(rule).not.toMatch(/word|budget/i);
    expect(rule).not.toContain('Ask the tech lead to split the Spec.');
    expect(rule).toContain(
      'A diff that will pass the line cap of `scripts/pr-checks.mts` is not a stop:'
    );
    expect(rule).toContain(
      'A plan run writes a size decision. Its options are "accept the size" and "split the Spec". It recommends "accept the size".\n- The plan run then drafts the whole plan and opens the plan PR.'
    );
    expect(rule).toContain(
      'No build stops for the line cap. If the approved plan accepts the size, the build writes nothing more about it.'
    );
    expect(rule).toContain(
      'If the plan has no accepted size, and the diff passes the line cap, the build writes a "Big:" line that gives the size. The PR stays a draft.'
    );
    expect(scope).toContain(
      'A Chore gets no plan PR if it needs a secret. Comment'
    );
    expect(scope).not.toContain('needs a secret or is too big');
  });

  it('has the plan prompt block a Chore plan PR for a secret only', () => {
    const plan = read('claude-plan.yml');

    expect(plan).toContain(
      'If a Chore needs a secret, open no plan PR (.claude/rules/topics/scope.md, hand-back rule).'
    );
    expect(plan).not.toContain('or is too big');
  });

  it('has the Plan PR rule say that the approving review records the recommended options', () => {
    const plans = readFileSync(
      join(root, '.claude/rules/topics/plans.md'),
      'utf8'
    );

    expect(plans).toContain(
      'The approving review answers each open decision that it does not answer with its recommended option. A **Blocking** decision, or one with no `Recommended:` letter, stays open, and the approval stops.'
    );
  });

  // `npm run plan:new` lists the related issues (.claude/rules/topics/plans.md, related-issues rule).
  it('runs plan:new for the related issues, and keeps the comment line', () => {
    const plan = read('claude-plan.yml');

    expect(plan).toContain(
      'Run `npm run plan:new -- ${{ github.event.issue.number }} <slug>`.'
    );
    expect(plan).toContain(
      '.claude/rules/topics/plans.md, related-issues rule'
    );
    expect(
      readFileSync(join(root, '.claude/rules/topics/plans.md'), 'utf8')
    ).toContain('<a id="related-issues"></a>');
    expect(plan).toContain('"Related issues read: none"');
  });

  // settings.json denies `gh api` a method or a body, so a blocker is linked through `gh issue edit`.
  it('links a blocker with gh issue edit, not a POST', () => {
    const plan = read('claude-plan.yml');

    expect(plan).toContain(
      '`gh issue edit ${{ github.event.issue.number }} --add-blocked-by <other>`'
    );
    expect(plan).not.toMatch(/gh api -X|--jq \.id/);
  });
});

// Claude's report and full output stay off the public run page on every run; run-summary writes
// the page from the scanned summary instead.
describe('the claude-code-action steps', () => {
  const name = 'anthropics/claude-code-action';
  const using = (steps: Step[]) =>
    steps.find(step => step.uses?.startsWith(`${name}@`));

  it.each([
    ['the run-claude action', () => runClaudeSteps()],
    ['claude-code-review.yml', () => reviewSteps()],
    ['claude-unblock.yml', () => refreshSteps()],
  ])('show no report and no full output in %s', (_where, steps) => {
    expect(using(steps())?.with).toMatchObject({
      display_report: false,
      show_full_output: false,
    });
  });
});

// A build checks out the commit the approval recorded and no other (scripts/agent-approve.mts).
describe('the approved-commit check', () => {
  type Job = {
    outputs?: Record<string, string>;
    steps?: Step[];
    with?: Record<string, unknown>;
  };
  const check = () =>
    runnerStep('Check that the branch is at the approved commit');
  const index = (name: string) =>
    runnerSteps().findIndex(step => step.name === name);

  it('is an input of the shared runner, empty unless a build passes it', () => {
    const { inputs } = (
      parse(read('claude-run.yml')) as {
        on: { workflow_call: { inputs: Record<string, unknown> } };
      }
    ).on.workflow_call;

    expect(inputs.head).toMatchObject({ default: '', type: 'string' });
  });

  // After the checkout it reads and before the browser install: a stop then costs no install and no
  // model run, and the safety net has the token and the start time it needs.
  it('runs with the bot’s token, after the checkout and before the browser install, only when a head is given', () => {
    const at = index('Check that the branch is at the approved commit');

    expect(check()?.id).toBe('head');
    expect(check()?.if).toBe("inputs.head != ''");
    expect(check()?.env).toMatchObject({
      GH_TOKEN: '${{ steps.bot.outputs.token }}',
      HEAD: '${{ inputs.head }}',
    });
    expect(index("Create the bot's token")).toBeLessThan(at);
    expect(index('Prepare the workspace')).toBeLessThan(at);
    expect(index('Note the start time')).toBeLessThan(at);
    expect(index('Install Playwright')).toBeGreaterThan(at);
  });

  // The check commented already; the safety net would add "finished without commenting". When its
  // comment failed, the net still speaks.
  it('keeps the safety net quiet after a stop that commented', () => {
    expect(runnerStep('If Claude left no comment, post one')?.if).toBe(
      "always() && inputs.kind != 'respond' && steps.head.outputs.commented != 'true'"
    );
  });

  it('is fed by the approval: the review commit in, the recorded head out to the build', () => {
    const { approve, build } = (
      parse(read('claude-build.yml')) as { jobs: Record<string, Job> }
    ).jobs;
    const record = approve.steps?.find(step => step.id === 'approve');

    expect(record?.env?.COMMIT).toBe('${{ github.event.review.commit_id }}');
    expect(approve.outputs?.head).toBe('${{ steps.approve.outputs.head }}');
    expect(build.with?.head).toBe('${{ needs.approve.outputs.head }}');
  });

  // The step's script, with a `git` that answers the head it is given and a `gh` that records its call.
  describe('the step', () => {
    const approved = 'a'.repeat(40);
    // `ghFails` makes the comment fail, as a GitHub error would.
    const runCheck = (now: string, ghFails = false) => {
      const { log, ...result } = runScript(
        check()?.run,
        {
          gh: `echo "$@" >> "$LOG"\nexit ${ghFails ? 1 : 0}`,
          git: `echo ${now}`,
        },
        { HEAD: approved, THREAD: '42' }
      );

      return { ...result, comments: log };
    };

    it('passes, saying so, when the branch is at the approved commit', () => {
      const { comments, outputs, status, stdout } = runCheck(approved);

      expect(status).toBe(0);
      expect(stdout).toContain(`At the approved commit ${approved}.`);
      expect(comments).toBe('');
      expect(outputs).toBe('');
    });

    it('fails without saying it commented when the comment fails', () => {
      const { comments, outputs, status } = runCheck('b'.repeat(40), true);

      expect(status).toBe(1);
      expect(comments).toContain('pr comment 42 --body');
      expect(outputs).toBe('');
    });

    it('comments on the PR with both commits, says so, and fails when the branch has moved', () => {
      const moved = 'b'.repeat(40);
      const { comments, outputs, status } = runCheck(moved);

      expect(status).toBe(1);
      expect(outputs).toBe('commented=true\n');
      expect(comments).toContain('pr comment 42 --body');
      expect(comments).toContain(
        'Not built: the branch moved after the approval'
      );
      expect(comments).toContain(`\`${approved.slice(0, 7)}\``);
      expect(comments).toContain(`\`${moved.slice(0, 7)}\``);
      expect(comments).toContain('Approve the plan again.');
    });
  });
});

// The build rewords the issues that a plan answer changes, before it writes code
// (plans/chores/C886-reword-step.md).
describe('the reword step of build.md', () => {
  const build = () => agent('build.md');

  it('is step 1, before the tests run', () => {
    expect(build()).toMatch(/^1\. <a id="reword"><\/a>\*\*Reword\.\*\*/m);
    expect(build().indexOf('<a id="reword">')).toBeLessThan(
      indexIn(
        build(),
        'build.md'
      )(
        'Run the checks that the [checks-per-run table](../../.claude/rules/topics/tests.md#checks-per-run) gives a CI build'
      )
    );
  });

  it('runs the Spec checks, finds a plan PR and skips a body that holds the answer', () => {
    expect(build()).toContain('[Spec checks](shared-spec-checks.md)');
    expect(build()).toContain(
      'gh pr list --state open --search "Closes #<n> in:body"'
    );
    expect(build()).toContain('already holds the new text and its cite');
  });

  it('.claude/rules/topics/plans.md links to the step', () => {
    expect(
      readFileSync(join(root, '.claude/rules/topics/plans.md'), 'utf8')
    ).toContain('[reword step](../../../.github/agent/build.md#reword)');
  });

  // How we work links the plan PR flow, which holds the link to the step.
  it('docs/how-we-work.md links to the rule that links the step', () => {
    expect(readFileSync(join(root, 'docs/how-we-work.md'), 'utf8')).toContain(
      'A respond run records a plan answer as the [plan PR flow](../.claude/rules/topics/plans.md#plan-pr-flow) says.'
    );
  });

  // A build checkout is the PR branch, so without this line the Spec checks read its files for `main`.
  it('uses origin/main for main in the Spec checks', () => {
    expect(build()).toContain(
      'Run the [Spec checks](shared-spec-checks.md) on each new body. Use `origin/main` for `main`.'
    );
  });
});

// A CI build checks the issue against main before it writes code, as a local build does
// (plans/chores/C888-plan-rule-owners.md).
describe('the stale-facts step of build.md', () => {
  const build = () => agent('build.md');

  // A build checkout holds one commit of the PR branch, so it has no origin/main until it fetches.
  it('fetches main after the first command and before the steps', () => {
    const fetch = build().indexOf('Then run `git fetch origin main`.');

    expect(fetch).toBeGreaterThan(build().indexOf('Your first command is'));
    expect(fetch).toBeLessThan(build().indexOf('## Steps'));
  });

  it('is step 2, after the reword and before the tests run', () => {
    expect(build()).toMatch(
      /^2\. \*\*Stale facts\.\*\* .*\.claude\/rules\/topics\/scope\.md#stale-facts/m
    );
    expect(build().indexOf('**Stale facts.**')).toBeLessThan(
      indexIn(
        build(),
        'build.md'
      )(
        'Run the checks that the [checks-per-run table](../../.claude/rules/topics/tests.md#checks-per-run) gives a CI build'
      )
    );
  });

  it('checks only what the issue cites as existing, and stops with a PR comment', () => {
    const scope = readFileSync(
      join(root, '.claude/rules/topics/scope.md'),
      'utf8'
    );

    expect(build()).toContain('On a mismatch, stop before you write code.');
    expect(scope).toContain('Check only what the issue cites as existing');
    expect(scope).toContain(
      '- In each other run, comment each mismatch on the issue, or on the PR in a build, and who fixes it.'
    );
  });
});

// A big departure is built and recorded as a "Big:" line, and the PR stays a draft
// (plans/chores/C1111-big-departure-draft.md).
describe('the big-departure rules of build.md', () => {
  const build = () => agent('build.md');
  const pullRequests = () =>
    readFileSync(join(root, '.claude/rules/topics/pull-requests.md'), 'utf8');

  it('builds the rest and writes a "Big:" line when a plan needs a package', () => {
    expect(agent('shared-ci.md')).toContain(
      '`npm install` is off, so you cannot add a package.'
    );
    expect(pullRequests()).toContain(
      'In a build or a fix review, if a change adds a dependency, build the work that needs no package. Write a "Big:" line that names the package.'
    );
    expect(build()).not.toContain('If a plan needs one, stop');
    expect(pullRequests()).not.toContain('If a plan needs one, stop');
  });

  // An approved "Big:" line stays in the plan, so only a line that the run wrote keeps a draft.
  it('keeps the PR a draft when this run wrote a "Big:" line', () => {
    expect(build()).toContain(
      'Set the `hand-back` label and the draft state as the CI build row of the [draft-state table](../../.claude/rules/topics/pull-requests.md#draft-state) says.'
    );
    expect(pullRequests()).toMatch(
      /^\| CI build +\| Runs `gh pr ready <n>`, unless a CI build condition below holds[^|]*\|/m
    );
    expect(pullRequests()).toContain('**CI build conditions.**');
    expect(pullRequests()).toMatch(/^- The run wrote a "Big:" line\.$/m);
    expect(pullRequests()).not.toContain('The plan has a "Big:" line');
  });

  // A local session adds ready-after-render before its render (plans/chores/C1885-local-ready-after-render.md).
  it('names the ready-after-render label in step 4 of Changing the design system', () => {
    const canvas = readFileSync(join(root, 'design/CANVAS.md'), 'utf8');

    expect(canvas).toContain(
      'If the `build-local` row of the draft-state table in the pull request rules says so, the session adds the label `ready-after-render` before the run.'
    );
    expect(build()).toContain('Add `ready-after-render` as step 5 says.');
  });

  it('gives the build-local row of the draft-state table the ready-after-render label', () => {
    const row = pullRequests()
      .split('\n')
      .find(line => line.startsWith('| `build-local`'));

    expect(row).toContain(
      'If neither holds and the session pushed a change to `design/canvas/`, it runs none. It adds `ready-after-render` before it starts Design: Render snapshots'
    );
    expect(row).toContain(
      'Adds `ready-after-render` only as the draft state cell says'
    );
  });

  it('lists each "Big:" line first in the final comment', () => {
    expect(build()).toContain(
      'Post the [final comment](../../.claude/rules/topics/pull-requests.md#final-comment) last.'
    );
    expect(pullRequests()).toMatch(
      /^\| Build +\| Last, whether checks pass or not \| Each "Big:" line first\./m
    );
  });

  it('writes a "Big:" line for a hand-back path that the table does not name', () => {
    expect(build()).toContain(
      '([hand-back rule](../../.claude/rules/topics/scope.md#hand-back))'
    );
    expect(
      readFileSync(join(root, '.claude/rules/topics/scope.md'), 'utf8')
    ).toContain(
      'If a build needs a hand-back path that the table does not name, write a "Big:" line. In CI, also add its row to the table.'
    );
  });
});

// A run that pushed a commit and left no comment gets its own text, so a build that passed does
// not read as a failure (plans/chores/C693-build-comment-on-pass.md).
describe('the safety net of claude-run.yml', () => {
  const net = () => runnerStep('If Claude left no comment, post one');
  const started = 'a'.repeat(40);
  const pushed = 'b'.repeat(40);

  // Pass and fail share one final instruction.
  it('tells the build agent to comment whether its checks pass or fail', () => {
    expect(agent('build.md')).toMatch(
      /^6\. Post the \[final comment\]\(\.\.\/\.\.\/\.claude\/rules\/topics\/pull-requests\.md#final-comment\) last\.$/m
    );
    expect(
      readFileSync(join(root, '.claude/rules/topics/pull-requests.md'), 'utf8')
    ).toContain('| Build            | Last, whether checks pass or not |');
  });

  it('records the head at the start, with the start time', () => {
    expect(runnerStep('Note the start time')?.run).toContain(
      'START_SHA=$(git rev-parse HEAD)'
    );
  });

  it('gets the branch and the start head through its environment', () => {
    expect(net()?.env).toMatchObject({ REF: '${{ inputs.ref }}' });
    expect(net()?.run).toContain('$START_SHA');
  });

  // The net's script, with a `gh` that answers each call and logs the ones that write.
  // `head` is what the branch API returns. `apiFails` makes that call fail like a 404: gh
  // writes the error body to stdout and exits 1.
  const runNet = ({
    apiFails = false,
    head = started,
    plan = false,
    ref = 'chore/C1-example',
  }) => {
    const branch = apiFails
      ? `echo '{"message":"Branch not found","status":"404"}'\n    exit 1`
      : `echo ${head}`;

    return runScript(
      net()?.run,
      {
        gh: `case "$1" in
  issue)
    case "$2" in
      view) echo 0 ;;
      *) echo "$@" >> "$LOG" ;;
    esac ;;
  pr) ;;
  api)
    echo "$@" >> "$LOG"
    ${branch} ;;
esac`,
      },
      {
        BOT_LOGIN: 'kinscape[bot]',
        GH_REPO: 'owner/repo',
        OUTCOME: 'failure',
        PLAN: String(plan),
        REF: ref,
        RUN_URL: 'https://example.test/run',
        START_SHA: started,
        STARTED: '2026-01-01T00:00:00Z',
        THREAD: '42',
      }
    );
  };

  it('says the agent pushed a commit, with the step outcome, when the branch head moved', () => {
    const { log, status } = runNet({ head: pushed });

    expect(status).toBe(0);
    expect(log).toContain('api repos/owner/repo/branches/chore/C1-example');
    expect(log).toContain(
      'issue comment 42 --body The agent pushed a commit but left no comment (step outcome: failure). See the [run](https://example.test/run).'
    );
    expect(log).not.toContain('finished without commenting');
  });

  it('keeps the current text when the branch head did not move', () => {
    const { log, status } = runNet({});

    expect(status).toBe(0);
    expect(log).toContain('The agent finished without commenting');
    expect(log).not.toContain('pushed a commit');
    expect(log).not.toContain('issue edit');
  });

  // A plan run has no `ref`, so it never reads a branch and still returns the Spec as blocked.
  it('keeps the current text and swaps the label on a plan run', () => {
    const { log, status } = runNet({ head: pushed, plan: true, ref: '' });

    expect(status).toBe(0);
    expect(log).not.toContain('api ');
    expect(log).toContain('The agent finished without commenting');
    expect(log).toContain(
      'issue edit 42 --remove-label status: ready-for-agent --add-label status: blocked'
    );
  });

  it('keeps the current text when the branch read fails', () => {
    const { log, status } = runNet({ apiFails: true });

    expect(status).toBe(0);
    expect(log).toContain('The agent finished without commenting');
    expect(log).not.toContain('pushed a commit');
  });
});

// A reply to an @claude comment runs through the shared runner as `kind: respond`
// (plans/chores/C657-shared-run-respond.md). Tag mode posts its own comment, and a step of the
// runner adds :eyes: to the text that tags Claude. There is nothing for the gate to check.
describe('the respond run of claude-run.yml', () => {
  type RunnerJob = {
    if?: string;
    needs?: string | string[];
    steps?: Step[];
  };
  const runner = () =>
    parse(read('claude-run.yml')) as {
      jobs: Record<string, RunnerJob>;
      on: {
        workflow_call: {
          inputs: Record<string, { default?: unknown; required?: boolean }>;
        };
      };
    };
  const step = runnerStep;

  it('asks for no prompt, so tag mode reads the comment', () => {
    expect(runner().on.workflow_call.inputs.prompt).toMatchObject({
      default: '',
    });
    expect(runner().on.workflow_call.inputs.prompt.required).toBeUndefined();
  });

  it('skips the gate and the return job, and runs Claude and the summary without the gate', () => {
    const { gate, return: back, run, summary } = runner().jobs;

    expect(gate.if).toBe("inputs.kind != 'respond'");
    expect(back.if).toContain("inputs.kind == ''");
    expect(run.if).toContain("inputs.kind == 'respond'");
    expect(run.if).toContain("needs.gate.outputs.go == 'true'");
    expect(run.if, 'a failed gate stops the run').toContain(
      "needs.gate.result == 'success'"
    );
    expect(run.if, 'a skipped gate skips its dependants').toContain(
      '!cancelled()'
    );
    expect(summary.if).toContain("inputs.kind == 'respond'");
    expect(summary.if).toContain("needs.gate.outputs.go == 'true'");
  });

  // Tag mode fetches the PR branch before it sets git auth, so the checkout needs the token.
  it('mints the bot’s token first and has the checkout keep it only for a respond run', () => {
    const steps = runner().jobs.run.steps ?? [];
    const prepare = step('Prepare the workspace');

    expect(steps[0].id).toBe('bot');
    expect(prepare?.with).toMatchObject({
      'persist-credentials':
        "${{ inputs.kind == 'respond' && 'true' || 'false' }}",
      token: '${{ steps.bot.outputs.token }}',
    });
    expect(steps.slice(1, 3).map(({ name }) => name)).toEqual([
      'Show that the respond run started',
      'Prepare the workspace',
    ]);
  });

  it('leaves the start comment and the browser install to Claude', () => {
    expect(step('Show that the run started')?.if).toBe(
      "inputs.kind != 'respond'"
    );
    expect(step('Install Playwright')?.if).toBe(
      "inputs.playwright && inputs.kind != 'respond'"
    );
  });

  // The seeded e2e of a fix or a build run (plans/chores/C1402-seeded-agent-e2e.md).
  describe('the seeded database of a fix or a build run', () => {
    const names = [
      'Start Postgres',
      'Migrate the database',
      'Seed the synthetic Account and Tree',
      'Name the failed setup steps',
    ];
    const runs = [
      { inputs: { kind: 'fix' }, result: true },
      { inputs: { kind: '' }, result: true },
      { inputs: { kind: '', plan: true }, result: false },
      { inputs: { kind: 'respond' }, result: false },
      { inputs: { kind: 'resolve' }, result: false },
    ];

    it('starts, migrates and seeds Postgres before Claude, each step allowed to fail', () => {
      const all = runnerSteps().map(({ name }) => name);
      const first = all.indexOf('Start Postgres');

      expect(all.slice(first, first + 4)).toEqual(names);
      expect(first).toBeGreaterThan(all.indexOf('Install Playwright'));
      expect(all.indexOf('Name the failed setup steps')).toBeLessThan(
        all.indexOf('Run Claude Code')
      );
      expect(runnerStep('Start Postgres')?.run).toBe(
        'scripts/ci-postgres.sh e2e'
      );
      expect(runnerStep('Migrate the database')?.run).toBe(
        'npm run db:migrate'
      );
      expect(runnerStep('Seed the synthetic Account and Tree')?.run).toBe(
        'node scripts/seed-ci.mts'
      );

      for (const name of names.slice(0, 3)) {
        expect(runnerStep(name)?.['continue-on-error']).toBe(true);
      }
    });

    it('runs only on a fix or a build', () => {
      for (const { inputs, result } of runs) {
        expect(
          evaluate(String(runnerStep(names[0])?.if), {}, inputs),
          JSON.stringify(inputs)
        ).toBe(result);
      }
    });

    it('names the failed steps only when Start Postgres was not skipped', () => {
      expect(runnerStep(names[3])?.if).toBe(
        "steps.postgres.outcome != 'skipped'"
      );
    });

    it('runs each later database step only after the one before it passed', () => {
      expect(runnerStep('Migrate the database')?.if).toBe(
        "steps.postgres.outcome == 'success'"
      );
      expect(runnerStep('Seed the synthetic Account and Tree')?.if).toBe(
        "steps.migrate.outcome == 'success'"
      );
    });

    it('adds the failed-step sentence to the prompt', () => {
      expect(runnerStep('Run Claude Code')?.with?.prompt).toBe(
        '${{ inputs.prompt }}${{ steps.setup.outputs.sentence }}'
      );
    });

    const sentence = (outcomes: Record<string, string>) =>
      runScript(runnerStep('Name the failed setup steps')?.run, {}, outcomes)
        .outputs;
    const ok = {
      BROWSER: 'success',
      MIGRATE: 'success',
      POSTGRES: 'success',
      SEED: 'success',
    };

    it('says that no setup step failed', () => {
      expect(sentence(ok)).toBe('sentence= No setup step failed.\n');
    });

    it('names each failed setup step', () => {
      expect(sentence({ ...ok, BROWSER: 'failure' })).toContain(
        ' These setup steps failed: Install Playwright.'
      );
      expect(
        sentence({ ...ok, MIGRATE: 'skipped', POSTGRES: 'failure' })
      ).toContain(
        ' These setup steps failed: Start Postgres, Migrate the database.'
      );
      expect(sentence({ ...ok, SEED: 'failure' })).toContain(
        ' These setup steps failed: Seed the synthetic Account and Tree.'
      );
    });

    it('gives the script the outcome of each step', () => {
      expect(runnerStep('Name the failed setup steps')?.env).toEqual({
        BROWSER: '${{ steps.browser.outcome }}',
        MIGRATE: '${{ steps.migrate.outcome }}',
        POSTGRES: '${{ steps.postgres.outcome }}',
        SEED: '${{ steps.seed.outcome }}',
      });
      expect(runnerStep('Install Playwright')?.id).toBe('browser');
    });

    it('has the e2e:seeded script, and no workflow writes the flag to GITHUB_ENV', () => {
      const scripts = packageScripts();
      const files = ['.github/workflows', '.github/actions'].flatMap(folder =>
        readdirSync(join(root, folder), {
          recursive: true,
          withFileTypes: true,
        })
          .filter(entry => entry.isFile())
          .map(entry => join(entry.parentPath, entry.name))
      );

      expect(scripts['e2e:seeded']).toBe(
        'KINSCAPE_MEMORY_SIGN_IN=1 playwright test'
      );
      expect(scripts['design:check']).toBe('playwright test --project=design');
      expect(files.length).toBeGreaterThan(0);

      for (const file of files) {
        const bad = readFileSync(file, 'utf8')
          .split('\n')
          .filter(
            line =>
              line.includes('KINSCAPE_MEMORY_SIGN_IN') &&
              line.includes('GITHUB_ENV')
          );

        expect(bad, file).toEqual([]);
      }
    });

    it('gives the rules the new test text, rows and note', () => {
      const text = rules('tests.md');

      expect(text).toContain(
        'Change only the inputs or the steps of a named test. Never skip, delete or loosen it.'
      );
      expect(text).toContain(
        'If you cannot run a failed e2e test, you can still change a named test.'
      );
      expect(text).toMatch(
        /^\| CI build +\|.*`npm run e2e:seeded -- <file>`.*`npm run design:check -- -g "design: <screen>"`/m
      );
      expect(text).toMatch(
        /^\| CI build +\|.*Name each spec file and screen in the final comment\. CI runs the full e2e and design suites on the ready PR\./m
      );
      expect(text).not.toMatch(
        /^\| CI build +\|.*`npm run (e2e:seeded|design:check)` once/m
      );
      expect(text).toMatch(/^\| CI build +\| As `build-local`\./m);
      // The seeded run has no gallery spec and no design spec.
      expect(text).toMatch(
        /^\| CI build +\|.*\(not a gallery or design spec\)/m
      );
      expect(text).toMatch(
        /^\| Fix review, `fix-review-local` +\|.*`npm run e2e:seeded`.*before and after the fix/m
      );
      expect(text).toContain(
        'If a database step failed, run `npm run e2e` in place of `npm run e2e:seeded`.'
      );
      expect(text).toContain('If `Install Playwright` failed, run no e2e.');
      expect(text).toContain(
        'If the prompt has no sentence about setup steps, run `npm run e2e` in place of `npm run e2e:seeded`.'
      );
      expect(text).toContain(
        'Name the failed step and each e2e test that you did not run in the final comment.'
      );
    });
  });

  // Tag mode may reply in a review thread, which the net's comment count does not see.
  it('leaves the safety net to the other runs', () => {
    expect(step('If Claude left no comment, post one')?.if).toContain(
      "inputs.kind != 'respond'"
    );
  });

  it('gives tag mode read access to CI results', () => {
    expect(step('Run Claude Code')?.with?.additional_permissions).toBe(
      "${{ inputs.kind == 'respond' && 'actions: read' || '' }}"
    );
  });
});

// Two checks with one name hide which run failed. A check is "<caller job> / <runner job>" for a call
// of claude-run.yml and the job's name, or its id, otherwise.
describe('the check names of the Claude workflows', () => {
  const runnerNames = Object.values(jobsOf('claude-run.yml')).map(
    job => job.name
  );
  const checks = readdirSync(join(root, '.github/workflows'))
    .filter(file => /^claude-.+\.yml$/.test(file) && file !== 'claude-run.yml')
    .flatMap(file =>
      Object.entries(jobsOf(file)).flatMap(([id, job]) =>
        callsRunner(job)
          ? runnerNames.map(name => `${job.name} / ${name}`)
          : [job.name ?? id]
      )
    );

  it('are all different', () => {
    expect(checks.filter((name, at) => checks.indexOf(name) !== at)).toEqual(
      []
    );
  });

  it('show a reply as "Respond / Run Claude" and a review as "Review"', () => {
    expect(checks).toContain('Respond / Run Claude');
    expect(checks).toContain('Respond / Result');
    expect(checks).toContain('Review');
    expect(checks).toContain('Review result');
  });
});

// Only a summary of Claude's transcript is uploaded, written by the script from main after a clean
// secret scan (plans/chores/C415-transcript-summary.md). The keep-claude-output action holds those
// steps once (plans/chores/C481-keep-claude-output.md). A runner's temp directory isn't always
// /home/runner/work/_temp, so every path starts at runner.temp.
const KEEP = 'henetiriki/kinscape/.github/actions/keep-claude-output';
const NODE_STEP = 'Install Node for the summary';
const SUMMARY_STEPS = [
  'Clear the summary script folder',
  'Fetch the summary script',
  NODE_STEP,
  "Summarise Claude's output",
  'Scan the summary for secrets',
];
const named = (steps: Step[], name: string) =>
  steps.filter(step => step.name === name);

describe('the keep-claude-output action', () => {
  // The copy gitleaks scanned, not the summary it was copied from.
  const SCANNED =
    '${{ runner.temp }}/gitleaks/scan/claude-execution-output.json';

  it('uploads the scanned summary alone, for 7 days, replacing an earlier attempt, after a clean scan', () => {
    const uploads = keepSteps().filter(step =>
      step.uses?.startsWith('actions/upload-artifact@')
    );

    expect(uploads).toHaveLength(1);
    expect(uploads[0].if).toBe(
      "always() && steps.scan.outputs.clean == 'true'"
    );
    expect(uploads[0].with).toEqual({
      // The review's changes-since step looks the artifact up by the exact name, and the denial audit
      // by the name and by names that start with it, so a suffix must follow it.
      name: 'claude-execution-output${{ inputs.name_suffix }}',
      // A re-run of a failed job uploads under the same name; without this the upload fails on it.
      overwrite: true,
      path: SCANNED,
      'retention-days': 7,
    });
  });

  it('takes the thread the scan comments on, whether to set up Node and a name suffix', () => {
    const { inputs } = keepAction();

    expect(Object.keys(inputs).sort()).toEqual([
      'name_suffix',
      'setup_node',
      'thread',
    ]);
    expect(inputs.thread.required).toBe(true);
    expect(inputs.setup_node.default).toBe('true');
    // Empty, so a caller that gives none (and the review's lookup by exact name) keeps the old name.
    expect(inputs.name_suffix.default).toBe('');
  });

  // A branch or the agent could leave a symlink, file or repo at that path for checkout to follow.
  it('clears the folder, then summarises with the script from main', () => {
    const all = keepSteps();
    const [clear] = named(all, 'Clear the summary script folder');
    const [checkout] = named(all, 'Fetch the summary script');
    const [summarise] = named(all, "Summarise Claude's output");

    expect(clear.run).toBe('rm -rf .claude-summary-script');
    expect(all.indexOf(clear)).toBe(all.indexOf(checkout) - 1);
    expect(checkout.with).toMatchObject({
      path: '.claude-summary-script',
      'persist-credentials': false,
      ref: 'main',
    });
    expect(summarise.run).toBe(
      'node .claude-summary-script/scripts/agent-transcript.mts "$RUNNER_TEMP/claude-execution-output.json" "$RUNNER_TEMP/claude-summary/claude-execution-output.json" "$HOME/.claude/projects"'
    );
  });

  it('runs the summary steps even when Claude failed, and never fails on them', () => {
    for (const name of SUMMARY_STEPS) {
      expect(named(keepSteps(), name), name).toEqual([
        expect.objectContaining({
          'continue-on-error': true,
          if:
            name === NODE_STEP
              ? "always() && inputs.setup_node == 'true'"
              : 'always()',
        }),
      ]);
    }
  });

  // A failed upload of a clean summary is a real failure: the next review would miss it.
  it('fails the job when the upload fails', () => {
    const [upload] = keepSteps().filter(step =>
      step.uses?.startsWith('actions/upload-artifact@')
    );

    expect(upload['continue-on-error']).toBeUndefined();
  });

  it('scans with the script from main, the thread it is given and the workflow token', () => {
    const [step] = named(keepSteps(), 'Scan the summary for secrets');

    expect(step.id).toBe('scan');
    expect(step.run).toBe(
      'bash .claude-summary-script/scripts/scan-summary.sh'
    );
    // The gitleaks pin is in the script, from main, so one edit moves every caller at once.
    expect(step.env).toEqual({
      GH_REPO: '${{ github.repository }}',
      GH_TOKEN: '${{ github.token }}',
      RUN_URL:
        '${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}',
      THREAD: '${{ inputs.thread }}',
    });
  });
});

describe('the callers of the keep-claude-output action', () => {
  const THREAD =
    '${{ github.event.issue.number || github.event.pull_request.number }}';

  const keepCall = (steps: () => Step[]) =>
    steps().filter(step => step.uses?.includes('keep-claude'));

  // run-claude's callers set up Node in setup-workspace; the review and the refresh job have none, so
  // the action does. The refresh job runs once per freed Spec, so its upload name ends with the Spec's
  // number and the scan comments on that Spec. A re-run replaces the upload (overwrite), so no attempt.
  // The review lets a failed upload pass (plan C1406): `Run Claude` fails only when Claude or a post fails.
  // The run job calls it right after `Run Claude Code`, outside the step that has the time limit.
  const runSteps = () => runJob().steps;

  it('calls it in claude-run.yml right after Claude, with no copy in run-claude', () => {
    const steps = runSteps();
    const at = steps.findIndex(step => step.name === 'Run Claude Code');

    expect(keepCall(() => steps)[0]).toBe(steps[at + 1]);
    // A stalled summary step must leave the job time to push a stopped build.
    expect(steps[at + 1]['timeout-minutes']).toBe(2);
    expect(keepCall(runClaudeSteps)).toEqual([]);
  });

  describe.each([
    [
      'claude-run.yml',
      runSteps,
      { setup_node: 'false', thread: THREAD },
      undefined,
    ],
    ['claude-code-review.yml', reviewSteps, { thread: THREAD }, true],
    [
      'the refresh job of claude-unblock.yml',
      refreshSteps,
      {
        name_suffix: '-${{ matrix.spec.number }}',
        thread: '${{ matrix.spec.number }}',
      },
      undefined,
    ],
  ])('%s', (_, steps, inputs, continueOnError) => {
    it('calls it once, from a pinned main commit, after every run of Claude', () => {
      const calls = keepCall(steps);

      expect(calls).toHaveLength(1);
      expect(own(calls[0].uses)).toBe(KEEP);
      expect(calls[0].if).toBe('always()');
      expect(calls[0]['continue-on-error']).toBe(continueOnError);
      expect(calls[0].with).toEqual(inputs);
    });

    it('carries no copy of its steps', () => {
      const text = JSON.stringify(steps());

      for (const name of SUMMARY_STEPS) {
        expect(named(steps(), name), name).toEqual([]);
      }
      expect(
        steps().filter(step =>
          step.uses?.startsWith('actions/upload-artifact@')
        )
      ).toEqual([]);
      expect(text).not.toContain('claude-summary-script');
    });
  });

  // Pins could drift if one pin PR is delayed, leaving the callers on different code.
  it('pins it to the same commit in all three', () => {
    const pin = (steps: () => Step[]) => keepCall(steps)[0].uses?.split('@')[1];

    expect(pin(runSteps) ?? '').toMatch(/^[0-9a-f]{40}$/);
    expect(pin(reviewSteps)).toBe(pin(runSteps));
    expect(pin(refreshSteps)).toBe(pin(runSteps));
  });

  // Without pipefail, a failed comment lookup would read as "no comment yet" and post a second one.
  it('finds the No Claude review comment with pipefail on', () => {
    expect(named(reviewSteps(), 'Report a missing review')[0].shell).toBe(
      'bash'
    );
  });
});

// A stand-in for each program the scan step runs. Each logs its call to $RUNNER_TEMP/calls; STUB_*
// variables make one fail. tar installs gitleaks-stub as gitleaks, which exits with $STUB_GITLEAKS_EXIT.
const SCAN_STUBS: Record<string, string> = {
  curl: `#!/bin/bash
echo "curl $*" >> "$RUNNER_TEMP/calls"
[ -n "$STUB_CURL_FAIL" ] && exit 22
while [ "$#" -gt 0 ]; do [ "$1" = -o ] && echo tarball > "$2"; shift; done
`,
  gh: `#!/bin/bash
printf 'gh %s\n' "$*" >> "$RUNNER_TEMP/calls"
exit "\${STUB_GH_EXIT:-0}"
`,
  // Logs what it was asked to scan, what is in the folder it reads .gitleaksignore from, and any
  // config it would take from the environment.
  'gitleaks-stub': `#!/bin/bash
prev=""
for arg in "$@"; do
  [ "$prev" = dir ] && source="$arg"
  [ "$prev" = --gitleaks-ignore-path ] && ignore="$arg"
  prev="$arg"
done
{
  echo "gitleaks $*"
  echo "scanned: $(ls -A "$source" | xargs)"
  echo "ignore folder: $(ls -A "$ignore" | xargs)"
  echo "config env: \${GITLEAKS_CONFIG-}\${GITLEAKS_CONFIG_TOML-}"
} >> "$RUNNER_TEMP/calls"
exit "\${STUB_GITLEAKS_EXIT:-0}"
`,
  sha256sum: `#!/bin/bash
read -r line
echo "sha256sum $* $line" >> "$RUNNER_TEMP/calls"
[ -n "$STUB_SHA_FAIL" ] && exit 1
exit 0
`,
  tar: `#!/bin/bash
echo "tar $*" >> "$RUNNER_TEMP/calls"
cp "$(dirname "$0")/gitleaks-stub" "$4/gitleaks"
`,
};

// The action's scan step, which runs scripts/scan-summary.sh with its env.
const scanStep = () =>
  keepSteps().find(({ name }) => name === 'Scan the summary for secrets') as {
    env: Record<string, string>;
    run: string;
  } & Step;

// Runs scripts/scan-summary.sh with the action's env and the stubs, over a summary unless `summary`
// is false.
const scanScript = readFileSync(join(root, 'scripts/scan-summary.sh'), 'utf8');
const version = scanScript.match(/^GITLEAKS_VERSION=(\S+)$/m)?.[1];

const scan = (stubs: Record<string, string> = {}, summary = true) => {
  const step = scanStep();
  const dir = mkdtempSync(join(tmpdir(), 'scan-summary-'));
  const file = join(dir, 'claude-summary/claude-execution-output.json');
  const scanned = join(dir, 'gitleaks/scan/claude-execution-output.json');

  try {
    mkdirSync(join(dir, 'bin'));
    for (const [name, text] of Object.entries(SCAN_STUBS)) {
      writeFileSync(join(dir, 'bin', name), text, { mode: 0o755 });
    }
    // Files that would make gitleaks ignore findings, where a run could have left them.
    mkdirSync(join(dir, 'gitleaks'));
    writeFileSync(join(dir, 'gitleaks/.gitleaksignore'), 'all');
    if (summary) {
      mkdirSync(join(dir, 'claude-summary'));
      writeFileSync(file, '{}');
      writeFileSync(join(dir, 'claude-summary/.gitleaks.toml'), 'allow');
    }
    // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
    const log = execFileSync('bash', [join(root, 'scripts/scan-summary.sh')], {
      encoding: 'utf8',
      env: {
        ...step.env,
        // Config an earlier step could set through $GITHUB_ENV, to allowlist everything.
        GITLEAKS_CONFIG: '/allow-all.toml',
        GITLEAKS_CONFIG_TOML: 'allow-all',
        ...stubs,
        GH_REPO: 'owner/repo',
        GH_TOKEN: 'token',
        GITHUB_OUTPUT: join(dir, 'output'),
        NODE_ENV: 'test',
        PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
        RUN_URL: 'https://run',
        RUNNER_TEMP: dir,
        THREAD: '7',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const text = (path: string) =>
      existsSync(path) ? readFileSync(path, 'utf8') : '';

    return {
      calls: text(join(dir, 'calls')),
      dir,
      kept: existsSync(file) || existsSync(scanned),
      log,
      output: text(join(dir, 'output')),
      scanned: existsSync(scanned),
    };
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

describe('the scan step', () => {
  it('pins gitleaks to a version and its SHA-256', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(scanScript).toMatch(/^GITLEAKS_SHA256=[0-9a-f]{64}$/m);
  });

  it('downloads, checks and runs gitleaks on the summary, and says clean', () => {
    const { calls, dir, output, scanned } = scan();

    expect(calls).toContain(
      `https://github.com/gitleaks/gitleaks/releases/download/v${version}/gitleaks_${version}_linux_x64.tar.gz`
    );
    expect(calls).toMatch(
      /^sha256sum --check --quiet [0-9a-f]{64} {2}\S+\/gitleaks\.tar\.gz$/m
    );
    expect(calls).toContain(
      `gitleaks dir ${dir}/gitleaks/scan --no-banner --verbose --redact --exit-code 2 --gitleaks-ignore-path ${dir}/gitleaks\n`
    );
    expect(calls).not.toContain('gh ');
    expect(output).toBe('clean=true\n');
    expect(scanned).toBe(true);
  });

  it.each([
    [
      'gitleaks finds something',
      { STUB_GITLEAKS_EXIT: '2' },
      "gitleaks found a possible secret in Claude's output",
    ],
    [
      'gitleaks fails',
      { STUB_GITLEAKS_EXIT: '1' },
      "The secret scan of Claude's output failed",
    ],
    [
      'the download fails',
      { STUB_CURL_FAIL: '1' },
      "The secret scan of Claude's output failed",
    ],
    [
      'the checksum differs',
      { STUB_SHA_FAIL: '1' },
      "The secret scan of Claude's output failed",
    ],
  ])('keeps nothing and comments on the thread when %s', (_, stubs, why) => {
    const { calls, kept, output } = scan(stubs);

    expect(output).toBe('');
    expect(kept).toBe(false);
    expect(calls).toContain(
      "gh api repos/owner/repo/issues/7/comments -f body=## :rotating_light: Claude's output not kept"
    );
    expect(calls).toContain(
      `${why}, so [the run](https://run) uploaded no summary.`
    );
  });

  // A branch or the agent could leave a .gitleaksignore or .gitleaks.toml that allowlists a finding.
  it('scans a copy of the summary alone, with no ignore file or config from the environment', () => {
    const { calls } = scan();

    expect(calls).toContain('scanned: claude-execution-output.json\n');
    expect(calls.match(/^ignore folder: (.*)$/m)?.[1].split(' ')).toEqual([
      'gitleaks',
      'gitleaks.tar.gz',
      'scan',
    ]);
    expect(calls).toContain('config env: \n');
  });

  it('runs gitleaks only on a download that checks out', () => {
    expect(scan({ STUB_SHA_FAIL: '1' }).calls).not.toContain('gitleaks dir');
  });

  it('warns in the log when it cannot comment', () => {
    const { kept, log } = scan({ STUB_GH_EXIT: '1', STUB_GITLEAKS_EXIT: '2' });

    expect(kept).toBe(false);
    expect(log).toContain(
      "::warning::gitleaks found a possible secret in Claude's output: no summary uploaded."
    );
  });

  it('does nothing without a summary', () => {
    const { calls, output } = scan({}, false);

    expect(calls).toBe('');
    expect(output).toBe('');
  });
});

// A tag or branch can be moved to other code, and these actions run `npm ci` with the App token.
// Dependabot bumps a SHA with its tag in the comment; actions-pin-update.yml moves our own.
describe('the composite actions', () => {
  const ACTIONS = join(root, '.github/actions');
  const OWN = 'henetiriki/kinscape/';
  const actions = readdirSync(ACTIONS, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
  // Every `uses:` in an action's steps, except a local `./` action.
  const used = (name: string) =>
    (
      parse(readFileSync(join(ACTIONS, name, 'action.yml'), 'utf8')) as {
        runs: { steps?: Step[] };
      }
    ).runs.steps
      ?.flatMap(step => (step.uses ? [step.uses] : []))
      .filter(uses => !uses.startsWith('./')) ?? [];
  const unpinned = (uses: string) => !/@[0-9a-f]{40}$/.test(uses);

  it('checks the third-party steps of setup-workspace', () => {
    expect(
      used('setup-workspace').filter(uses => !uses.startsWith(OWN)).length
    ).toBeGreaterThan(0);
  });

  it.each(actions)(
    'pins every step in %s to a 40-character SHA, ours included',
    name => {
      expect(
        used(name).filter(unpinned),
        `${name} uses an action with another ref`
      ).toEqual([]);
    }
  );
});

// Each list is a space-separated set of files in .github/agent/ that become the system prompt.
// A typo is a 404 on the first live run; the order is the order Claude reads them, with
// shared-ci.md first and build.md last (respond.md points to build.md "below").
describe('the agent files a workflow loads', () => {
  const lists = [
    ['claude-respond.yml', /^[ \t]*agent_files: (.+)$/m],
    ['claude-plan.yml', /^[ \t]*agent_files: (.+)$/m],
    ['claude-build.yml', /^[ \t]*agent_files: (.+)$/m],
    ['claude-fix-review.yml', /^[ \t]*agent_files: (.+)$/m],
    ['claude-resolve-conflict.yml', /^[ \t]*agent_files: (.+)$/m],
    ['claude-unblock.yml', /^[ \t]*files: (.+)$/m],
  ] as const;

  // shared-spec-checks.md holds the checks that the refresh and the respond agent run on a Spec's body.
  // A run that loads one of those prompts without it skips the checks and fails no step.
  it.each(lists)(
    'load shared-spec-checks.md exactly when they load refresh.md or respond.md, in %s',
    (file, pattern) => {
      const names = read(file).match(pattern)?.[1].split(' ') ?? [];
      const runsChecks =
        names.includes('refresh.md') || names.includes('respond.md');

      expect(
        names.includes('shared-spec-checks.md'),
        `${file} must load shared-spec-checks.md exactly when it loads refresh.md or respond.md`
      ).toBe(runsChecks);
    }
  );

  // shared-evidence.md holds the evidence facts that a refresh follows (refresh.md links it).
  it.each(lists)(
    'load shared-evidence.md exactly when they load refresh.md, in %s',
    (file, pattern) => {
      const names = read(file).match(pattern)?.[1].split(' ') ?? [];

      expect(
        names.includes('shared-evidence.md'),
        `${file} must load shared-evidence.md exactly when it loads refresh.md`
      ).toBe(names.includes('refresh.md'));
    }
  );

  it.each(lists)(
    'are in .github/agent/, shared-ci.md first and build.md last, in %s',
    (file, pattern) => {
      const names = read(file).match(pattern)?.[1].split(' ') ?? [];
      const build = names.indexOf('build.md');

      expect(names[0], `${file} must list shared-ci.md first`).toBe(
        'shared-ci.md'
      );
      expect(
        names.filter(name => !existsSync(join(root, '.github/agent', name))),
        `${file} lists files that are not in .github/agent/`
      ).toEqual([]);
      expect(
        build === -1 || build === names.length - 1,
        `${file} must list build.md last`
      ).toBe(true);
    }
  );
});

// A refresh lists each item of the parts that the Ready check names, so a partial pass shows
// (plans/chores/C1133-spec-check-items.md). The link keeps one copy of that list of parts.
describe('the item lines of shared-spec-checks.md', () => {
  const checks = () => agent('shared-spec-checks.md');

  it('links to the Ready check, and .claude/rules/topics/pull-requests.md has that anchor', () => {
    expect(checks()).toContain(
      '(../../.claude/rules/topics/pull-requests.md#ready-check)'
    );
    expect(
      readFileSync(join(root, '.claude/rules/topics/pull-requests.md'), 'utf8')
    ).toContain('<a id="ready-check"></a>');
  });

  // The unblock run's closing line in refresh.md comes after the Spec-check lines.
  it('puts the item lines after the four check lines, and keeps a last line last', () => {
    const at = indexIn(checks(), 'shared-spec-checks.md');
    const items = at('After the four check lines, list each item');

    expect(at('Write one line for each check')).toBeLessThan(items);

    for (const line of [
      '`<part> <n>: matches main`',
      '`<part> <n>: D<k>`',
      '`<part> <n>: Not checked: <reason>`',
      '`<part>: empty`',
      'A respond run and a build write only the four check lines.',
      'If another file puts a line last, keep that line last.',
    ]) {
      expect(at(line)).toBeGreaterThan(items);
    }
  });
});

// What each run that a PR label starts has in common. `job` is the job that calls the shared runner.
describe.each([
  { file: 'claude-fix-review.yml', job: 'fix', label: 'fix-review' },
  {
    file: 'claude-resolve-conflict.yml',
    job: 'resolve',
    label: 'resolve-conflict',
  },
])('the $label workflow', ({ file, job, label }) => {
  const { jobs } = labelRun(file);

  // The title and body are text from outside the team.
  it('gives the prompt the PR number alone', () => {
    const prompt = String(jobs()[job].with?.prompt);

    expect(prompt).toContain('${{ github.event.pull_request.number }}');
    expect(prompt).not.toMatch(UNTRUSTED_EVENT_TEXT);
  });

  it('removes the label after the run, passed or failed, but not after a skip', () => {
    expect(unlabelScript(jobs().unlabel, job)).toContain(`labels/${label}`);
  });
});

// Adding the label `fix-review` to a PR has Claude fix the review's findings
// (plans/chores/C467-fix-review-label.md). The run-name repeats the job's `if:`.
describe('the fix-review workflow', () => {
  const { condition, jobs, workflow } = labelRun('claude-fix-review.yml');

  it('starts when a label is added to a pull request, and on nothing else', () => {
    expect(workflow().on).toEqual({ pull_request: { types: ['labeled'] } });
  });

  it('runs only for the owner’s label on an open, ready PR from a branch in this repo, also a hand-back', () => {
    const text = flat(jobs().fix.if);

    expect(text).toContain("github.event.label.name == 'fix-review'");
    expect(text).toContain("github.event.pull_request.state == 'open'");
    expect(text).toContain('!github.event.pull_request.draft');
    expect(text).toContain(
      'github.event.pull_request.head.repo.full_name == github.repository'
    );
    // A `hand-back` PR gets a run. fix-review.md tells the run to edit no hand-back path.
    expect(text).not.toContain('hand-back');
    // Only the tech lead starts a write-enabled run, as claude-plan.yml has it.
    expect(text).toContain('github.actor == github.repository_owner');
  });

  it('shows "Fix review" or "Skipped Fix review" with the title, on the job’s condition', () => {
    const name = workflow()['run-name'];

    expect(name).toContain("format('Fix review: {0}'");
    expect(name).toContain("format('Skipped Fix review: {0}'");
    expect(condition()).toBe(flat(jobs().fix.if));
  });

  it('calls the shared runner from a pinned main commit: head branch, Sonnet, no plan', () => {
    const { uses, with: inputs } = jobs().fix;

    expect(uses).toMatch(
      /^henetiriki\/kinscape\/\.github\/workflows\/claude-run\.yml@[0-9a-f]{40}$/
    );
    expect(inputs).toMatchObject({
      agent_files: 'shared-ci.md fix-review.md',
      model_args: '--model sonnet',
      ref: '${{ github.event.pull_request.head.ref }}',
      thread: '${{ github.event.pull_request.number }}',
    });
    // The run is not a plan. It installs the browser for the seeded e2e.
    expect(inputs).not.toHaveProperty('plan');
    expect(inputs).toMatchObject({ playwright: true });
  });

  // What a runner needs to run a fix: without the input the caller's workflow is invalid, without
  // KIND the gate checks for a draft plan PR and stops every ready PR, without VERB the run says "Building".
  const expectFixRunner = (text: string) => {
    const runner = parse(text) as {
      jobs: Record<string, LabelJob>;
      on: { workflow_call: { inputs: Record<string, unknown> } };
    };
    const step = (job: string, find: (step: Step) => boolean) =>
      runner.jobs[job].steps?.find(find);

    expect(runner.on.workflow_call.inputs.kind).toMatchObject({
      default: '',
      type: 'string',
    });
    expect(step('gate', ({ id }) => id === 'gate')?.env?.KIND).toBe(
      "${{ inputs.kind || inputs.plan && 'plan' || 'build' }}"
    );
    expect(
      step('run', ({ name }) => name === 'Show that the run started')?.env?.VERB
    ).toBe(
      "${{ inputs.kind == 'fix' && 'Fixing' || inputs.kind == 'resolve' && 'Resolving' || inputs.plan && 'Planning' || 'Building' }}"
    );
    // Only a plan or a build hands an issue back.
    expect(runner.jobs.return.if).toBe(
      "always() && inputs.kind == '' && needs.run.result != 'cancelled'"
    );
  };

  // Reads the working tree's runner. Until actions-pin-update.yml moves the caller's pin, the pinned
  // commit is checked by hand (`git show <pin>:.github/workflows/claude-run.yml`).
  it('has the shared runner gate the run as a fix', () => {
    expect(jobs().fix.with).toMatchObject({ kind: 'fix' });
    expectFixRunner(read('claude-run.yml'));
  });

  // A hand-back PR gets a fix review (plans/chores/C1685-fix-review-hand-back.md). The run leaves a
  // finding on a hand-back path, and names the steps of a design system fix that the design-system
  // rule leaves, for a local session.
  it('tells the run to edit no hand-back path and to name what it leaves, in fix-review.md and the skill', () => {
    const text = flat(agent('fix-review.md'));
    const skill = readFileSync(
      join(root, '.claude/skills/fix-review-local/SKILL.md'),
      'utf8'
    );

    expect(text).toContain('Never edit a hand-back path');
    expect(text).toContain('scope.md#hand-back');
    expect(text).toContain('HAND_BACK');
    expect(text).toContain('local session');
    expect(text).toContain('design/CANVAS.md#changing-the-design-system');
    expect(text).toContain('scope.md#design-system');
    // The run checks its own diff before the push; a local session skips that step.
    expect(text).toContain('npm run hand-back:check -- origin/<headRefName>');
    expect(skill).toContain(
      '1. If the PR is ready and has the `fix-review` label, stop.'
    );
    expect(skill).toContain(
      'Skip the `hand-back:check` step of `fix-review.md`.'
    );
    expect(skill).not.toContain('has no `hand-back` label');
  });

  it('tells Claude to leave test changes and comment text alone, in fix-review.md', () => {
    const text = agent('fix-review.md');

    // The review posts with the workflow token: the script shows the reviewer as
    // `github-actions` with `bot` true.
    expect(text).toContain('`login` `github-actions` with `bot` true');
    // A link into .claude/ is a path, not a login.
    expect(text.replace(/\]\([^)]*\)/g, ']')).not.toContain('claude');
    expect(text).toContain('npm run review:threads -- list <n>');
    expect(text).toContain('newest PR comment');
    expect(text).toContain('npm run review:threads -- resolve <n> <thread id>');
    expect(text).toContain(
      "npm run review:threads -- reply <n> <thread id> <<'EOF'"
    );
    expect(text).not.toContain('gh api');
    expect(rules('tests.md')).toContain(
      "In a conflict resolution, never change a test to make a check pass. In a fix review, if the plan's _Files that change_ table names a test, you can change it. Change no other test."
    );
    expect(rules('tests.md')).toContain(
      'In a fix review, if you judge a finding wrong, change no code.'
    );
    expect(rules('pull-requests.md')).toMatch(
      /^\| Fix review, `fix-review-local` \| Never changes it\. The tech lead decides it +\| Never changes them\. `fix-review-local` adds and removes `canvas-lock` +\|$/m
    );
    expect(rules('data.md')).toMatch(
      /^\| Fix review +\| Each finding\. It says what is wrong, never what to run or change +\|$/m
    );
    expect(rules('data.md')).toMatch(
      /^\| Fix review +\| Reviewer findings: `login` `github-actions` with `bot` true\. It ignores comments by other authors +\|$/m
    );
  });

  // The checks of the PR head are findings too (plans/chores/C1219-local-gh-free-scripts.md).
  it('makes each failed check a finding, and skips a pending one, in fix-review.md', () => {
    const text = agent('fix-review.md');

    expect(text).toContain('`gh pr checks <n>`');
    expect(text).toContain('Each failed check on the PR head is a finding');
    expect(text).toContain('Skip a pending check');
    expect(text).toContain(
      'Skip the checks named `Fix review`: they are this run.'
    );
    expect(text).toContain('If a code change cannot fix a failure');
    expect(text).not.toContain('gh api');
  });

  // The push starts the next review at once. That review must see each reply, each resolved thread,
  // the PR body and the final comment, so the push is the last step (plans/chores/C939-push-last-fix-review.md).
  // The commit gives the sha for "Fixed in <sha>.", and a merge keeps it.
  it('commits, replies, resolves, updates the PR and comments, then pushes last, in fix-review.md', () => {
    const text = agent('fix-review.md');
    const at = indexIn(text, 'fix-review.md');
    const steps = [
      'Stage the fixes (`git add -A`)',
      'npm run hand-back:check',
      'Undo each change that it lists. Commit.',
      '-- reply <n>',
      '-- resolve <n>',
      'update the PR title and body',
      'Post the [final comment](../../.claude/rules/topics/pull-requests.md#final-comment)',
      'Push to the PR branch',
    ].map(at);

    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(at('"Fixed in <sha>."')).toBeLessThan(at('Push to the PR branch'));
    expect(text).toContain('Leave a thread for a person open');
    expect(text).not.toContain('except in step 8');
    expect(text).not.toContain('gh pr ready');
    expect(rules('pull-requests.md')).toMatch(
      /^\| Fix review +\| Before the push +\| Each "Big:" line first\./m
    );
  });

  // A big departure is built and recorded, not left (plans/chores/C1111-big-departure-draft.md).
  it('makes a big-departure fix and writes a "Big:" line, in fix-review.md', () => {
    const text = agent('fix-review.md');

    const departures = rules('pull-requests.md');

    expect(departures).toContain(
      'In a build or a fix review, do these steps for each other big departure:\n\n- Build the change that you judge correct.\n- In the plan, write one line under `## Deviations` that starts with "Big:". Give the reason.'
    );
    expect(departures).toContain(
      'In a build or a fix review, if a change adds a dependency'
    );
    expect(text).not.toContain("don't make it");
    expect(departures).not.toContain("don't make it");
    expect(text).toContain(
      '6. Post the [final comment](../../.claude/rules/topics/pull-requests.md#final-comment).'
    );
    expect(departures).toMatch(
      /^\| Fix review +\| Before the push +\| Each "Big:" line first\./m
    );
    expect(text).not.toContain('8. If you wrote');
  });

  // A failed push must not drop the fixes without a word, and must not lose the commits of another
  // person. A merge that fails, with or without a conflict, ends in the same comment.
  it('merges and pushes once more after a failed push, never rebases, then comments, in fix-review.md', () => {
    const text = agent('fix-review.md');
    const failed = text.indexOf('If the push fails');

    expect(failed).toBeGreaterThan(text.indexOf('Push to the PR branch'));

    const rule = text.slice(failed);
    const at = indexIn(rule, 'the failed-push rule');
    const order = [
      'git merge origin/<headRefName>',
      'Run the checks again',
      'Push once more',
      'If the merge fails, run `git merge --abort`. Push nothing. Post the failure comment',
      'If the second push fails, post the failure comment',
      'the fixes are not on the branch',
    ].map(at);

    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(rules('git.md')).toContain(
      '- In a fix review or a conflict resolution, do not do these:\n  - rebase;\n  - force-push.'
    );
  });

  // The local fixer asks before it changes a file. A question after the first fix comes too late
  // (plans/chores/C939-push-last-fix-review.md).
  it('lists the findings and asks every question before the first fix, in the fix-review-local skill', () => {
    const text = readFileSync(
      join(root, '.claude/skills/fix-review-local/SKILL.md'),
      'utf8'
    );
    const at = indexIn(text, 'the skill');
    const order = [
      'List the findings before you change a file',
      'Ask the tech lead about each finding',
      'Ask every question before the first fix',
      'Fix a clear finding without a question',
    ].map(at);

    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(text).toContain('Leave a thread open only if the tech lead says so');
    expect(text).toContain(
      'If the merge fails or the second push fails, also tell the tech lead in the session'
    );
    expect(text).not.toContain('After the push, reply');
    expect(text).not.toContain('--undo');
  });

  // A sandboxed local session cannot run `gh`, so the skill uses the fetch scripts
  // (plans/chores/C1219-local-gh-free-scripts.md).
  it('uses the fetch-based thread script and no gh call, in the fix-review-local skill', () => {
    const text = readFileSync(
      join(root, '.claude/skills/fix-review-local/SKILL.md'),
      'utf8'
    );

    expect(text).toContain('`npm run review:threads:local`');
    expect(text).toContain('It needs `GH_TOKEN`');
    expect(text).not.toContain('GH_REPO=');
    expect(text).not.toContain('gh api graphql');
  });

  // The `Review` job counts threads only (plan C1406): a finding with no line goes in a findings file.
  it('writes the findings with no line to a file, and posts a resolved, unaddressed finding again, in review.md', () => {
    const text = agent('review.md').replace(/\s+/g, ' ');

    expect(text).not.toContain('Earlier findings still open');
    expect(text).not.toContain('Open findings');
    // eslint-disable-next-line sonarjs/publicly-writable-directories -- the review hook allows this fixed path
    expect(text).toContain('/tmp/agent-findings.json');
    expect(text).toContain('a finding with no line');
    expect(text).toContain('as a new finding');
  });
});

// Adding the label `resolve-conflict` to a PR has Claude merge main into its branch
// (plans/chores/C641-resolve-conflict-label.md). The run-name repeats the job's `if:`.
describe('the resolve-conflict workflow', () => {
  const { condition, jobs, workflow } = labelRun('claude-resolve-conflict.yml');

  // `pull_request` never runs on a PR with a merge conflict.
  it('starts when a label is added to a pull request, even a conflicted one, and on nothing else', () => {
    expect(workflow().on).toEqual({
      pull_request_target: { types: ['labeled'] },
    });
  });

  it('runs only for the owner’s label on an open PR, a draft too, from a branch in this repo, a hand-back too', () => {
    const text = flat(jobs().resolve.if);

    expect(text).toContain("github.event.label.name == 'resolve-conflict'");
    expect(text).toContain("github.event.pull_request.state == 'open'");
    // A draft plan PR falls behind main too.
    expect(text).not.toContain('draft');
    expect(text).toContain(
      'github.event.pull_request.head.repo.full_name == github.repository'
    );
    // A `hand-back` PR gets a run. resolve-conflict.md tells the run to edit no hand-back path.
    expect(text).not.toContain('hand-back');
    expect(flat(workflow()['run-name'])).not.toContain('hand-back');
    expect(text).toContain('github.actor == github.repository_owner');
  });

  it('shows "Resolve conflict" or "Skipped Resolve conflict" with the title, on the job’s condition', () => {
    const name = workflow()['run-name'];

    expect(name).toContain("format('Resolve conflict: {0}'");
    expect(name).toContain("format('Skipped Resolve conflict: {0}'");
    expect(condition()).toBe(flat(jobs().resolve.if));
  });

  it('calls the shared runner from a pinned commit as a resolve: head branch, Sonnet, no plan', () => {
    const { uses, with: inputs } = jobs().resolve;

    expect(uses).toMatch(
      /^henetiriki\/kinscape\/\.github\/workflows\/claude-run\.yml@[0-9a-f]{40}$/
    );
    expect(inputs).toMatchObject({
      agent_files: 'shared-ci.md resolve-conflict.md',
      kind: 'resolve',
      model_args: '--model sonnet',
      ref: '${{ github.event.pull_request.head.ref }}',
      thread: '${{ github.event.pull_request.number }}',
    });
    expect(inputs).not.toHaveProperty('plan');
    expect(inputs).not.toHaveProperty('playwright');
  });

  it('tells Claude to merge, never rebase or force-push, and to abort when unsure, in resolve-conflict.md', () => {
    const text = agent('resolve-conflict.md');

    // The checkout has depth 1, so the merge needs main's history (D1).
    expect(text).toContain('git fetch --unshallow origin main');
    expect(text).toContain('git merge --no-commit --no-ff origin/main');
    expect(rules('git.md')).toContain(
      '- In a fix review or a conflict resolution, do not do these:\n  - rebase;\n  - force-push.'
    );
    expect(rules('git.md')).toContain('Never merge a PR.');
    expect(text).toContain('git merge --abort');
    expect(text).toContain("If you can't tell which side is right");
    expect(rules('tests.md')).toContain(
      'In a conflict resolution, never change a test to make a check pass.'
    );
    expect(rules('pull-requests.md')).toMatch(
      /^\| Resolve conflict +\| Never changes it +\| Never changes them\. `resolve-conflict-local` adds and removes `canvas-lock` +\|$/m
    );
    expect(rules('data.md')).toMatch(
      /^\| Resolve conflict \| Each conflict +\|$/m
    );
  });

  // A hand-back PR gets a resolve run (plans/chores/C1711-resolve-conflict-hand-back.md). The run
  // aborts the merge on a conflict in a hand-back path, and the skill stops while the label is on.
  it('tells the run to edit no hand-back path, to check the merge twice and to abort, in resolve-conflict.md and the skill', () => {
    const text = flat(agent('resolve-conflict.md'));
    const at = indexIn(text, 'resolve-conflict.md');
    const skill = readFileSync(
      join(root, '.claude/skills/resolve-conflict-local/SKILL.md'),
      'utf8'
    );
    const check = 'npm run hand-back:check -- --merge origin/main';

    expect(text).toContain('Never edit a hand-back path');
    expect(text).toContain('scope.md#hand-back');
    expect(text).toContain('local session');
    expect(at('git merge --no-commit --no-ff origin/main')).toBeLessThan(
      at(check)
    );
    expect(at(check)).toBeLessThan(at('git commit --no-edit'));
    expect(text.split(check)).toHaveLength(3);
    // A rule file that the PR changed stays marked: its checkout would load the PR's copy.
    expect(at('git diff --name-only origin/main...HEAD')).toBeLessThan(
      at('git update-index --no-skip-worktree')
    );
    expect(text).toContain('git diff --name-only HEAD...origin/main');
    expect(text).toContain('If both lists hold an `S` file, push nothing.');
    // `flat()` joins lines, so a lost line break hides there: each rule starts its own bullet.
    const bullets = (raw: string) =>
      raw.split('\n').filter(line => line.startsWith('- '));

    expect(
      bullets(agent('resolve-conflict.md')).filter(
        line =>
          line.startsWith('- Never edit a hand-back path') ||
          line.startsWith('- Run `git merge --no-commit --no-ff origin/main`')
      )
    ).toHaveLength(2);
    expect(
      bullets(skill).filter(
        line =>
          line.startsWith('- If a board shows the design system change') ||
          line.startsWith('- If the merge or the push fails')
      )
    ).toHaveLength(2);
    expect(skill).toContain(
      '1. If the PR has the `resolve-conflict` label, stop.'
    );
    expect(skill).toContain(
      'Skip the `hand-back:check` steps of `resolve-conflict.md`.'
    );
    expect(skill).toContain('Resolve a conflict in a hand-back path.');
  });

  // C1701: two PRs that each add a shape always conflict on the one-line output file.
  it('regenerates the boundary file with map:shapes and never merges it by hand', () => {
    const text = agent('resolve-conflict.md');
    const at = indexIn(text, 'resolve-conflict.md');
    const scripts = packageScripts();

    expect(text).toContain(`Never merge \`${OUTPUT}\` by hand`);
    expect(text).toContain(`\`${SHAPES_DIR}/\``);
    expect(at('1. Run `npm run map:shapes`.')).toBeLessThan(
      at('npm run validate:boundaries')
    );
    expect(at('npm run validate:boundaries')).toBeLessThan(
      at(`git add -- ${OUTPUT}`)
    );
    expect(scripts).toHaveProperty('map:shapes');
    expect(scripts).toHaveProperty('validate:boundaries');
  });
});

// The review posts no status line for its earlier findings (plan C1406): the `Review` job counts threads.
describe('review.md', () => {
  it('has every review list what it checked', () => {
    expect(agent('review.md').replace(/\s+/g, ' ')).toContain(
      'Never post "No issues" alone. List the plan items and rules you checked.'
    );
  });
});

// The agent learns each denied command from a denial, so one line names them (plan C1216).
describe('the denied-commands line of the CI prompts', () => {
  const denied = ['grep', 'cat', 'head', 'sed', '|', '>', 'git -C'];

  it.each(['shared-ci.md', 'review.md'])(
    'names each denied command and the read form to use, in %s',
    file => {
      const line = agent(file)
        .split('\n')
        .find(text => text.includes('`git grep`'));

      expect(line, `${file} needs a line that names git grep`).toBeDefined();
      for (const command of denied) {
        expect(line).toContain(`\`${command}\``);
      }
      expect(line).toContain('Read');
    }
  );
});

// A stand-in for `gh api -H "Accept: application/vnd.github.raw"
// "repos/owner/repo/contents/<path>?ref=main"`: fails for any other arguments, prints the local
// file, and fails for one that is not there or for a path with `..`, as the API does with a 404
// (gh prints "gh: Not Found (HTTP 404)"). It logs each path it is asked for to $RUNNER_TEMP/gh-calls.
// With STUB_FAIL_FIRST=n, the first n calls (for STUB_FAIL_PATH, if set) fail like a server error.
const GH = `#!/bin/bash
if [ "$#" -ne 4 ] || [ "$1" != api ] || [ "$2" != -H ] || [ "$3" != "Accept: application/vnd.github.raw" ]; then
  echo "unexpected gh call: $*" >&2; exit 1
fi
case "$4" in
  repos/owner/repo/contents/*\\?ref=main) ;;
  *) echo "unexpected gh call: $*" >&2; exit 1 ;;
esac
path="\${4#repos/owner/repo/contents/}"
path="\${path%\\?ref=main}"
case "/$path/" in
  *\\?*|*/../*|*//*) echo "unexpected gh call: $*" >&2; exit 1 ;;
esac
echo "$path" >> "$RUNNER_TEMP/gh-calls"
if [ -n "$STUB_FAIL_FIRST" ] && { [ -z "$STUB_FAIL_PATH" ] || [ "$path" = "$STUB_FAIL_PATH" ]; }; then
  failed=$(cat "$RUNNER_TEMP/gh-failed" 2>/dev/null || echo 0)
  if [ "$failed" -lt "$STUB_FAIL_FIRST" ]; then
    echo $((failed + 1)) > "$RUNNER_TEMP/gh-failed"; echo "HTTP 502" >&2; exit 1
  fi
fi
if ! [ -f "$STUB_ROOT/$path" ]; then
  echo "gh: Not Found (HTTP 404)" >&2; exit 1
fi
cat "$STUB_ROOT/$path"
`;

// The action's script, as the runner sees it: the run block of its one step.
const script = () => {
  const { runs } = parse(action()) as { runs: { steps: { run: string }[] } };

  return runs.steps[0].run;
};

// Runs the script with `gh` stubbed and reads what it left behind.
const load = (
  files: string,
  edit = (run: string) => run,
  extra: Record<string, string> = {}
) => {
  const settingsFile = extra.SETTINGS_FILE ?? 'settings.json';

  const dir = mkdtempSync(join(tmpdir(), 'load-agent-files-'));

  try {
    mkdirSync(join(dir, 'bin'));
    writeFileSync(join(dir, 'bin/gh'), GH, { mode: 0o755 });
    // The retries wait between tries; the tests don't.
    writeFileSync(join(dir, 'bin/sleep'), '#!/bin/bash\n', { mode: 0o755 });
    const log = execFileSync(
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
      'bash',
      ['-e', '-o', 'pipefail', '-c', edit(script())],
      {
        encoding: 'utf8',
        env: {
          AGENT_FILES: files,
          GH_REPO: 'owner/repo',
          MAIN_FILES: '',
          SETTINGS_FILE: settingsFile,
          ...extra,
          GH_TOKEN: 'token',
          GITHUB_STEP_SUMMARY: join(dir, 'summary.md'),
          NODE_ENV: 'test',
          PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
          RUNNER_TEMP: dir,
          STUB_ROOT: root,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    const out = (file: string) => readFileSync(join(dir, file), 'utf8');

    // What the script wrote under agent/main/, by repo path.
    const main = Object.fromEntries(
      (existsSync(join(dir, 'agent/main'))
        ? readdirSync(join(dir, 'agent/main'), {
            recursive: true,
            withFileTypes: true,
          })
        : []
      )
        .filter(entry => entry.isFile())
        .map(entry => {
          const path = join(entry.parentPath, entry.name);

          return [
            relative(join(dir, 'agent/main'), path),
            readFileSync(path, 'utf8'),
          ];
        })
    );

    return {
      calls: existsSync(join(dir, 'gh-calls'))
        ? out('gh-calls').split('\n').filter(Boolean)
        : [],
      log,
      main,
      settings: out(`agent/${settingsFile}`),
      summary: out('summary.md'),
      system: out('agent/system.md'),
      temp: dir,
    };
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

describe('the load-agent-files script', () => {
  const files = 'shared-ci.md respond.md build.md';

  it('joins the files, in order, each followed by a newline', () => {
    expect(load(files).system).toBe(
      files
        .split(' ')
        .map(file => `${agent(file)}\n`)
        .join('')
    );
  });

  // The settings name a GitHub-hosted runner's temp folder; the test's runner temp is elsewhere.
  it.each([
    [files, 'settings.json'],
    ['review.md', 'review-settings.json'],
    ['shared-ci.md refresh.md', 'refresh-settings.json'],
  ])(
    "downloads the settings for %s, denying this runner's temp folder too",
    (list, file) => {
      const { settings, temp } = load(list, undefined, { SETTINGS_FILE: file });
      const expected = JSON.parse(agent(file));

      expected.permissions.deny.push(`Read(/${temp}/**)`);

      expect(JSON.parse(settings)).toEqual(expected);
    }
  );

  it('shows the prompt in the log and the run summary', () => {
    const { log, summary, system } = load(files);

    expect(log).toContain(`::group::System prompt (${files})\n${system}`);
    expect(summary).toContain(
      `<details><summary>System prompt (${files})</summary>\n\n${system}`
    );
  });

  it('downloads the settings file it is told to, and loads the review files in order', () => {
    const { settings, system } = load('review.md review-code.md', undefined, {
      SETTINGS_FILE: 'review-settings.json',
    });

    expect(JSON.parse(settings).permissions.allow).toEqual(
      JSON.parse(agent('review-settings.json')).permissions.allow
    );
    expect(system).toBe(`${agent('review.md')}\n${agent('review-code.md')}\n`);
  });

  it('retries a download that fails, up to three tries', () => {
    expect(load(files, undefined, { STUB_FAIL_FIRST: '2' }).system).toContain(
      agent('shared-ci.md')
    );
    expect(() => load(files, undefined, { STUB_FAIL_FIRST: '3' })).toThrow();
  });

  it('fails on a file that is not in .github/agent/', () => {
    expect(() => load('shared-ci.md typo.md')).toThrow();
  });

  // The review's rule files and plugin marketplace (claude-code-review.yml), each written under
  // agent/main/ at its repo path, so a folder of them can be named as one.
  describe('the main files', () => {
    const repo = (path: string) => readFileSync(join(root, path), 'utf8');

    it('writes each under agent/main/ at its path, as main has it', () => {
      const { main } = load('review.md', undefined, {
        MAIN_FILES: mainFiles().join(' '),
      });

      expect(Object.keys(main).sort()).toEqual([...mainFiles()].sort());
      for (const path of mainFiles()) {
        expect(main[path], path).toBe(repo(path));
      }
    });

    it('writes none when given none', () => {
      expect(load(files).main).toEqual({});
    });

    it('retries a download that fails, up to three tries', () => {
      const failing = (first: string) => ({
        MAIN_FILES: 'AGENTS.md',
        STUB_FAIL_FIRST: first,
        STUB_FAIL_PATH: 'AGENTS.md',
      });

      expect(load('review.md', undefined, failing('2')).main['AGENTS.md']).toBe(
        repo('AGENTS.md')
      );
      expect(() => load('review.md', undefined, failing('3'))).toThrow();
    });

    // A pull request adds a guarded file to main_files before main has it (plans/chores/C1146-area-patterns.md).
    it('leaves out one that main does not have, and does not retry it', () => {
      const { calls, log, main } = load('review.md', undefined, {
        MAIN_FILES: 'AGENTS.md docs/typo.md docs/patterns/map.md',
      });

      expect(Object.keys(main).sort()).toEqual([
        'AGENTS.md',
        'docs/patterns/map.md',
      ]);
      expect(calls.filter(path => path === 'docs/typo.md')).toHaveLength(1);
      expect(log).toContain('main has no docs/typo.md');
    });

    it('fails on a settings file or an agent file that main does not have', () => {
      expect(() => load('nope.md')).toThrow();
      expect(() =>
        load(files, undefined, { SETTINGS_FILE: 'nope.json' })
      ).toThrow();
    });

    it('fails on a server error for a main file, after three tries', () => {
      expect(() =>
        load('review.md', undefined, {
          MAIN_FILES: 'AGENTS.md',
          STUB_FAIL_FIRST: '3',
          STUB_FAIL_PATH: 'AGENTS.md',
        })
      ).toThrow();
    });
  });

  // The stub fails on anything but the one call above, so each change here must fail the script.
  // An edit that matched nothing would leave the script as it is and the test would not throw.
  it.each([
    ['another ref', '?ref=main', '?ref=$GITHUB_REF'],
    ['another repo', 'repos/$GH_REPO', 'repos/other/repo'],
    ['no raw header', '-H "Accept: application/vnd.github.raw" ', ''],
    [
      'a path outside .github/agent/',
      '.github/agent/$f',
      '.github/agent/../$f',
    ],
  ])('fails on %s', (_, from, to) => {
    expect(script(), 'the script has the text the edit replaces').toContain(
      from
    );
    expect(() => load(files, run => run.replace(from, to))).toThrow();
  });
});

// The review runs with the workflow's token, so it posts as github-actions[bot], which the repo bars
// from approving (docs/repo-settings.md), and reads its rules, settings and plugin from main
// (plans/chores/C588-review-config-from-main.md).
describe('the review job of claude-code-review.yml', () => {
  const ACTION_NAME = 'anthropics/claude-code-action@';
  const LOAD = 'Load the review rules and settings';
  const COPY = "Put main's rule files in the checkout";
  const steps = () => reviewJob().steps;
  const claudeAt = () =>
    steps().findIndex(step => step.uses?.startsWith(ACTION_NAME));
  const claude = () => steps()[claudeAt()];

  it('runs Claude with the workflow token and the fewest permissions', () => {
    expect(claude().with?.github_token).toBe('${{ github.token }}');
    expect(reviewJob().permissions).toEqual({
      actions: 'read',
      contents: 'read',
      issues: 'read',
      'pull-requests': 'write',
    });
  });

  it('loads the files CLAUDE.md imports, the marketplace and this file from main, right after checkout', () => {
    expect(stepIndex(LOAD)).toBe(1);
    expect(stepNamed(LOAD).uses).toContain('load-agent-files');
    expect(stepNamed(LOAD).with?.main_files).toBe(mainFiles().join(' '));
    expect(mainFiles().filter(path => !existsSync(join(root, path)))).toEqual(
      []
    );
    expect(imports()).toEqual(['AGENTS.md']);
  });

  // The action restores CLAUDE.md from the base branch, but Claude reads its imports and the other
  // rule files from the checkout, so main's copies go there first. Adding an import to CLAUDE.md
  // fails this until the copy step takes it too.
  it("puts main's copies of the rule files in the checkout before Claude", () => {
    const listed = /for f in (.+); do/.exec(stepNamed(COPY).run ?? '')?.[1];

    expect(listed?.split(' ')).toEqual([
      ...imports(),
      ...PATTERN_FILES,
      ARCHITECTURE,
    ]);
    expect(missingImports(imports(), listed ?? '')).toEqual([]);
    expect(stepIndex(LOAD)).toBeLessThan(stepIndex(COPY));
    expect(stepIndex(COPY)).toBeLessThan(claudeAt());
  });

  // The status line shows which copies the PR changed, so it names the same files as the loop.
  it('shows the status of each file that the copy step takes', () => {
    const listed = /git status --short -- (.+)$/m.exec(
      stepNamed(COPY).run ?? ''
    )?.[1];

    expect(listed?.split(' ')).toEqual([
      ...imports(),
      ...PATTERN_FILES,
      ARCHITECTURE,
    ]);
  });

  // The same rule as the copy step of run-claude: a file that main lacks is deleted.
  it("deletes a file that main does not have, and copies main's others", () => {
    const dir = mkdtempSync(join(tmpdir(), 'review-copy-'));
    const run = (stepNamed(COPY).run ?? '').replace(
      /for f in .+; do/,
      'for f in AGENTS.md docs/writing.md docs/patterns/x.md; do'
    );

    try {
      mkdirSync(join(dir, 'repo/docs/patterns'), { recursive: true });
      mkdirSync(join(dir, 'agent/main/docs'), { recursive: true });
      writeFileSync(join(dir, 'repo/AGENTS.md'), 'branch\n');
      writeFileSync(join(dir, 'repo/docs/patterns/x.md'), 'branch\n');
      writeFileSync(join(dir, 'agent/main/AGENTS.md'), 'main\n');
      writeFileSync(join(dir, 'agent/main/docs/writing.md'), 'main\n');
      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
      execFileSync('git', ['init', '-q'], { cwd: join(dir, 'repo') });

      // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
      const result = spawnSync('bash', ['-e', '-c', run], {
        cwd: join(dir, 'repo'),
        encoding: 'utf8',
        env: { ...process.env, RUNNER_TEMP: dir },
      });

      expect(result.status).toBe(0);
      expect(readFileSync(join(dir, 'repo/AGENTS.md'), 'utf8')).toBe('main\n');
      expect(readFileSync(join(dir, 'repo/docs/writing.md'), 'utf8')).toBe(
        'main\n'
      );
      expect(existsSync(join(dir, 'repo/docs/patterns/x.md'))).toBe(false);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  it('installs the plugin from the marketplace loaded from main', () => {
    const marketplace = JSON.parse(
      readFileSync(join(root, MARKETPLACE), 'utf8')
    ) as { name: string; plugins: { name: string }[] };

    expect(claude().with?.plugin_marketplaces).toBe(
      '${{ runner.temp }}/agent/main/.github/claude-plugins'
    );
    expect(claude().with?.plugins).toBe(
      `${marketplace.plugins[0].name}@${marketplace.name}`
    );
  });

  // The action checked this itself while it minted its own token; with the workflow token it
  // doesn't, so the workflow does: Claude runs only on a copy identical to main's.
  describe("the check that this workflow is main's", () => {
    // Runs the step's script with `text` as the copy of the workflow the load step wrote (none when
    // undefined).
    const check = (text?: string) => {
      const dir = mkdtempSync(join(tmpdir(), 'review-check-'));

      try {
        if (text !== undefined) {
          mkdirSync(join(dir, 'agent/main/.github/workflows'), {
            recursive: true,
          });
          writeFileSync(join(dir, 'agent/main', REVIEW_WORKFLOW), text);
        }
        const { status, stdout } = spawnSync(
          // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
          'bash',
          ['-e', '-o', 'pipefail', '-c', stepNamed(MAIN_COPY_CHECK).run ?? ''],
          {
            cwd: root,
            encoding: 'utf8',
            env: {
              GITHUB_OUTPUT: join(dir, 'output'),
              NODE_ENV: 'test',
              PATH: process.env.PATH ?? '',
              RUNNER_TEMP: dir,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
          }
        );
        const output = existsSync(join(dir, 'output'))
          ? readFileSync(join(dir, 'output'), 'utf8')
          : '';

        return { output, status, stdout };
      } finally {
        rmSync(dir, { force: true, recursive: true });
      }
    };

    // review-gate.test.ts holds the `if:` of the steps that this check gates.
    it('comes right after the load and calls nothing', () => {
      expect(stepIndex(MAIN_COPY_CHECK)).toBe(stepIndex(LOAD) + 1);
      expect(stepNamed(MAIN_COPY_CHECK).id).toBe('same');
      expect(stepNamed(MAIN_COPY_CHECK).env).toBeUndefined();
      expect(stepNamed(MAIN_COPY_CHECK).run).not.toContain('gh ');
    });

    it("says same=true for main's copy and same=false for another", () => {
      expect(check(read('claude-code-review.yml'))).toMatchObject({
        output: 'same=true\n',
        status: 0,
      });
      expect(
        check(`${read('claude-code-review.yml')}\n# changed\n`)
      ).toMatchObject({ output: 'same=false\n', status: 0 });
    });

    it('fails, saying neither, when the load left no copy', () => {
      const { output, status, stdout } = check();

      expect(status).not.toBe(0);
      expect(output).toBe('');
      expect(stdout).toContain(
        "::error::The step above didn't load main's copy of this file."
      );
    });

    // Only the check's explicit "not main's" gets the comment; a failed check or a failed Claude fails the job.
    it('has the report step comment only when the check said the file differs', () => {
      const report = stepNamed('Report a missing review');

      expect(report.env?.SAME).toBe('${{ steps.same.outputs.same }}');
      expect(report.run).toContain('if [ "$SAME" != false ]; then');
      expect(report.run).not.toContain('cmp');
    });
  });
});

// claude-code-action denies `npm` and other commands that run code on a PR whose author lacks write
// access, and counts each `[bot]` author as one. Only the bot's own PR lifts that
// (plans/chores/C1028-agent-own-pr.md, .claude/rules/topics/security.md).
describe('the own-PR check', () => {
  const RULE =
    'set `restrict_untrusted_prs` to `false` only for a PR that the bot opened from a branch in this repo';
  const jobs = () =>
    (parse(read('claude-run.yml')) as { jobs: Record<string, Job> }).jobs;
  const own = () => jobs().own;
  const step = (name: string) => own().steps?.find(it => it.name === name);

  it('is an input of run-claude, true by default, and goes to claude-code-action', () => {
    const { inputs } = parse(
      readFileSync(join(root, '.github/actions/run-claude/action.yml'), 'utf8')
    ) as { inputs: Record<string, { default?: string }> };

    expect(inputs.restrict_untrusted_prs.default).toBe('true');
    expect(
      stepUsing('anthropics/claude-code-action')?.with?.restrict_untrusted_prs
    ).toBe('${{ inputs.restrict_untrusted_prs }}');
  });

  it('is skipped on a plan run, which has no PR', () => {
    expect(own().if).toBe('${{ !inputs.plan }}');
  });

  it('runs the script from main, so the PR branch cannot change it', () => {
    const checkout = own().steps?.[0];

    expect(checkout?.uses).toMatch(/^actions\/checkout@[0-9a-f]{40}$/);
    expect(checkout?.with).toMatchObject({
      'persist-credentials': false,
      ref: 'main',
    });
    expect(String(checkout?.with?.['sparse-checkout'])).toContain('scripts');
  });

  it('reads pull requests only: the token, and the job’s own token for the checkout', () => {
    const mint = step("Create the bot's token");
    const permissions = Object.keys(mint?.with ?? {}).filter(key =>
      key.startsWith('permission-')
    );

    expect(permissions).toEqual(['permission-pull-requests']);
    expect(mint?.with?.['permission-pull-requests']).toBe('read');
    expect(own().permissions).toEqual({ contents: 'read' });
  });

  it('gives the script the thread, the repo and the bot, each through env', () => {
    const check = step("Check whether it is the bot's own PR");

    expect(check?.id).toBe('own');
    expect(check?.run).toBe('node scripts/agent-own-pr.mts "$NUMBER"');
    expect(check?.env).toEqual({
      BOT_LOGIN: '${{ vars.KINSCAPE_BOT_LOGIN }}',
      GH_REPO: '${{ github.repository }}',
      GH_TOKEN: '${{ steps.bot.outputs.token }}',
      NUMBER: '${{ inputs.thread }}',
    });
    expect(own().outputs).toEqual({ own: '${{ steps.own.outputs.own }}' });
  });

  it('is needed by `run`, which keeps the restriction unless `own` found the bot’s PR', () => {
    const call = jobs().run.steps?.find(it =>
      it.uses?.includes('actions/run-claude@')
    );

    expect(jobs().run.needs).toEqual(['gate', 'own']);
    expect(jobs().run.if).toContain('!cancelled()');
    expect(call?.with?.restrict_untrusted_prs).toBe(
      "${{ needs.own.outputs.own == 'true' && 'false' || 'true' }}"
    );
  });

  it('is not used by the review or the unblock run', () => {
    expect(read('claude-code-review.yml')).not.toContain(
      'restrict_untrusted_prs'
    );
    expect(read('claude-unblock.yml')).not.toContain('restrict_untrusted_prs');
  });

  it('has the rule at the job and in .claude/rules/topics/security.md', () => {
    const security = readFileSync(
      join(root, '.claude/rules/topics/security.md'),
      'utf8'
    );

    // The comment wraps, so join its lines.
    expect(read('claude-run.yml').replace(/\n[ \t]*# /g, ' ')).toContain(RULE);
    expect(security.toLowerCase()).toContain(RULE.toLowerCase());
  });

  it('is not set to false in any other place', () => {
    const all = [
      ...readdirSync(join(root, '.github/workflows')).map(file => read(file)),
      readFileSync(join(root, '.github/actions/run-claude/action.yml'), 'utf8'),
    ].join('\n');

    expect(all.match(/restrict_untrusted_prs: .*false/g)).toHaveLength(1);
  });
});

describe('the model of claude-respond.yml', () => {
  const respond = parse(read('claude-respond.yml')) as {
    jobs: { respond: { with: { model_args: string } } };
  };
  const OPUS = '--model opus --effort high';
  const SONNET = '--model sonnet';
  const issue = { title: 'A Spec' };
  const pr = { pull_request: {}, title: 'A PR' };
  const plan = { pull_request: {}, title: 'C.1: A chore (plan)' };

  // Opus is for a plan PR, and for an issue thread, where Claude edits the body that the plan run reads.
  const cases: [string, object, string][] = [
    ['an issue is opened', { event: { issue } }, OPUS],
    ['a comment on an issue', { event: { comment: {}, issue } }, OPUS],
    ['a comment on a PR', { event: { comment: {}, issue: pr } }, SONNET],
    ['a comment on a plan PR', { event: { comment: {}, issue: plan } }, OPUS],
    ['a review of a PR', { event: { pull_request: pr, review: {} } }, SONNET],
    [
      'a review of a plan PR',
      { event: { pull_request: plan, review: {} } },
      OPUS,
    ],
    [
      'a review comment on a PR',
      { event: { comment: {}, pull_request: pr } },
      SONNET,
    ],
  ];

  it.each(cases)('for %s', (_name, github, expected) => {
    expect(evaluate(respond.jobs.respond.with.model_args, github)).toBe(
      expected
    );
  });
});

// Every agent loads the topic files whole, and they win over a role file
// (plans/chores/C1314-rule-topic-files.md, done checks 3 and 6).
describe('the topic-file precedence', () => {
  it('AGENTS.md states it and links each topic file', () => {
    const text = readFileSync(join(root, 'AGENTS.md'), 'utf8');

    expect(text).toContain(
      'A topic file wins over a role file. A role file only adds steps.'
    );
    const topics = readdirSync(join(root, '.claude/rules/topics'));

    expect(topics.length).toBeGreaterThan(0);
    for (const name of topics) {
      expect(text, name).toContain(`](.claude/rules/topics/${name})`);
    }
  });

  it('review-code.md flags a line that restates or contradicts a topic file', () => {
    expect(agent('review-code.md')).toContain(
      'Also flag one that contradicts a topic file (a file in `.claude/rules/topics/`).'
    );
  });
});
