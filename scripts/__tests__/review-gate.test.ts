import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  countJob,
  MAIN_COPY_CHECK,
  NOT_PLANS_ONLY,
  reviewJob,
  reviewWorkflow,
  stepIndex,
  stepNamed,
} from '@ks/scripts/__tests__/review-workflow';
import { runScript } from '@ks/scripts/__tests__/run-script';

// Plan C836 and plan C1406: `Run Claude` runs Claude and posts the findings. `Review` is a required
// check that counts the open threads and runs no Claude. A PR that changes only plans/** gets a
// green `Review` and no Claude run.
const PLANS = 'Find a PR that changes only plans';
const SINCE = 'Write the changes since the last review';
const KEEP = "Keep Claude's output";
const POST = 'Post the findings that have no line';
const FIRST = 'Fail when Run Claude failed';
const SPARSE = "Fetch main's scripts";
const CLAUDE = 'Run Claude Code';

describe('the steps of the Run Claude job', () => {
  it('has no path filter: a skipped required workflow stays pending', () => {
    expect(reviewWorkflow().on.pull_request).not.toHaveProperty('paths-ignore');
    expect(reviewWorkflow().on.pull_request).not.toHaveProperty('paths');
  });

  it('keeps the id claude-review and takes the name Run Claude', () => {
    expect(reviewJob().name).toBe('Run Claude');
  });

  it('lists the PR files after the check on main’s copy and before the first step it gates', () => {
    expect(stepIndex(PLANS)).toBeGreaterThan(stepIndex(MAIN_COPY_CHECK));
    expect(stepIndex(PLANS)).toBeLessThan(
      stepIndex('Show that the review started')
    );
    expect(stepNamed(PLANS).id).toBe('plans');
  });

  it.each(['Show that the review started', SINCE, CLAUDE])(
    'skips %s for a plans-only PR',
    name => {
      expect(stepNamed(name).if).toBe(NOT_PLANS_ONLY);
    }
  );

  it('leaves a plans-only PR green: nothing reports a missing review', () => {
    expect(stepNamed('Report a missing review').if).toBe(
      "!cancelled() && steps.claude-review.outputs.conclusion == '' && steps.plans.outputs.plans_only != 'true'"
    );
  });

  // A failed upload must not fail `Run Claude`: it fails only when Claude fails or a post fails.
  it('lets a failed upload of Claude’s output pass', () => {
    expect(stepNamed(KEEP)['continue-on-error']).toBe(true);
  });

  it('has no step that fails on open findings: the Review job counts them', () => {
    expect(stepIndex('Fail on open findings')).toBe(-1);
  });

  it('posts the findings with no line from main’s copy of the script, after Claude succeeded', () => {
    const steps = reviewJob().steps;
    const checkout = steps.findIndex(
      step =>
        step.uses?.startsWith('actions/checkout@') &&
        step.with?.ref === 'main' &&
        step.with?.path === '.main'
    );

    expect(checkout).toBeGreaterThan(stepIndex(CLAUDE));
    expect(steps[checkout].with?.['sparse-checkout']).toContain('scripts');
    expect(steps[checkout].if).toBe("steps.claude-review.outcome == 'success'");
    expect(stepIndex(POST)).toBeGreaterThan(checkout);
    expect(stepNamed(POST).if).toBe("steps.claude-review.outcome == 'success'");
    expect(stepNamed(POST).run).toContain(
      'node .main/scripts/review-findings.mts "$PR_NUMBER" /tmp/agent-findings.json'
    );
  });

  it('passes the PR’s text through env, not into the script', () => {
    for (const name of [PLANS, SINCE, POST]) {
      expect(stepNamed(name).run, name).not.toContain('${{');
    }
    expect(stepNamed(POST).env).toMatchObject({
      GH_REPO: '${{ github.repository }}',
      PR_NUMBER: '${{ github.event.pull_request.number }}',
    });
  });
});

describe('the Review job', () => {
  const stepsOf = () => countJob().steps;

  it('is the required check: it needs Run Claude, and a draft skips both jobs', () => {
    expect(countJob().name).toBe('Review');
    expect(countJob().needs).toBe('claude-review');
    expect(countJob().if).toBe(`!cancelled() && ${reviewJob().if}`);
  });

  it('reads the pull requests and checks out nothing before it knows Run Claude passed', () => {
    expect(countJob().permissions).toEqual({
      contents: 'read',
      'pull-requests': 'read',
    });
    expect(stepsOf()[0].name).toBe(FIRST);
    expect(stepsOf()[0].uses).toBeUndefined();
  });

  it('fails first, with an error, when Run Claude did not succeed', () => {
    const [first] = stepsOf();

    expect(first.if).toBe("needs.claude-review.result != 'success'");
    expect(runScript(first.run, {}, {})).toMatchObject({
      status: 1,
      stdout: '::error::Run Claude failed, so Review is red.\n',
    });
  });

  it('counts the open threads with main’s copy of the script', () => {
    const sparse = stepsOf().find(step => step.name === SPARSE);
    const count = stepsOf().at(-1);

    expect(sparse?.uses).toMatch(/^actions\/checkout@/);
    expect(sparse?.with).toMatchObject({ ref: 'main' });
    expect(sparse?.with?.['sparse-checkout']).toContain('scripts');
    expect(sparse?.with?.['sparse-checkout']).toContain('.nvmrc');
    expect(
      stepsOf().some(step => step.uses?.startsWith('actions/setup-node@'))
    ).toBe(true);
    expect(count?.run).toContain('node scripts/review-count.mts "$PR_NUMBER"');
    expect(count?.run).not.toContain('${{');
    expect(count?.env).toMatchObject({
      GH_REPO: '${{ github.repository }}',
      PR_NUMBER: '${{ github.event.pull_request.number }}',
    });
  });

  it('is not the job that Review result summarizes', () => {
    expect(reviewWorkflow().jobs.summary.needs).toBe('claude-review');
  });
});

describe('the step that finds a PR that changes only plans', () => {
  // `gh` prints $FILES, one path a line. It fails when $FAIL is set.
  const gh = `echo "$*" >> "$LOG"
[ -z "$FAIL" ] || exit 1
printf '%s' "$FILES"`;
  const find = (files: string[], fail = '') =>
    runScript(
      stepNamed(PLANS).run,
      { gh },
      {
        FAIL: fail,
        FILES: files.join('\n'),
        GH_REPO: 'owner/repo',
        PR_NUMBER: '7',
      }
    );

  it('reads the files of the PR', () => {
    expect(find(['plans/a.md']).log).toBe(
      'api --paginate repos/owner/repo/pulls/7/files --jq .[].filename\n'
    );
  });

  it.each([
    [['plans/chores/C1-a.md'], 'true'],
    [['plans/chores/C1-a.md', 'plans/README.md'], 'true'],
    [['plans/a.md', 'docs/b.md'], 'false'],
    [['scripts/plans/a.md'], 'false'],
    [['plans-old/a.md'], 'false'],
    [[], 'false'],
  ])('for %j says plans_only=%s', (files, expected) => {
    const { outputs, status } = find(files);

    expect({ outputs, status }).toEqual({
      outputs: `plans_only=${expected}\n`,
      status: 0,
    });
  });

  it('says false when the list fails, so Claude runs', () => {
    const { outputs, status } = find([], '1');

    expect({ outputs, status }).toEqual({
      outputs: 'plans_only=false\n',
      status: 0,
    });
  });
});

// `gh` answers each call from a fixture file under $FIX. It applies the call's --jq with jq, as gh
// does. Without a fixture, or with $FAIL set, it fails.
const GH_FIXTURES = `echo "$*" >> "$LOG"
[ -z "$FAIL" ] || exit 1
args="$*"
case "$args" in
  "run list "*) file="$FIX/runs.json" ;;
  *"/compare/"*) echo DIFF; exit 0 ;;
  "pr view "*) file="$FIX/commits.json" ;;
  *"/actions/runs/"*)
    id="\${args##*runs/}"; id="\${id%%/*}"
    case "$args" in
      *"/artifacts"*) file="$FIX/artifacts-$id.json" ;;
      *"/jobs"*) file="$FIX/jobs-$id.json" ;;
    esac ;;
esac
if [ -z "$file" ] || ! [ -f "$file" ]; then echo "unexpected gh call: $*" >&2; exit 1; fi
while [ "$#" -gt 0 ]; do
  [ "$1" != --jq ] || expr="$2"
  shift
done
jq -r "$expr" "$file"`;

// Runs a step over fixtures, given as file name and JSON.
const withFixtures = <T>(
  fixtures: Record<string, unknown>,
  run: (fix: string, dir: string) => T
) => {
  const dir = mkdtempSync(join(tmpdir(), 'review-gate-'));
  const fix = join(dir, 'fixtures');

  try {
    mkdirSync(fix);
    for (const [file, json] of Object.entries(fixtures)) {
      writeFileSync(join(fix, file), JSON.stringify(json));
    }

    return run(fix, dir);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

const HEAD = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const OLDER = 'c'.repeat(40);

describe('the step that writes the changes since the last review', () => {
  const run = (
    id: number,
    headSha: string,
    conclusion: string,
    { artifact = true, claude = 'success' } = {}
  ) => ({
    artifacts: {
      artifacts: artifact
        ? [{ expired: false, id: 1, name: 'claude-execution-output' }]
        : [],
    },
    id,
    jobs: {
      jobs: [{ conclusion: claude, name: reviewJob().name }],
    },
    list: { conclusion, databaseId: id, headSha },
  });

  type Run = ReturnType<typeof run>;

  // Runs the step. The PR holds the commits in `commits`; `attempt` is the run attempt.
  const since = (runs: Run[], commits = [OLD, OLDER, HEAD], attempt = '1') =>
    withFixtures(
      {
        'commits.json': { commits: commits.map(oid => ({ oid })) },
        'runs.json': runs.map(r => r.list),
        ...Object.fromEntries(
          runs.flatMap(r => [
            [`artifacts-${r.id}.json`, r.artifacts],
            [`jobs-${r.id}.json`, r.jobs],
          ])
        ),
      },
      (fix, dir) => {
        const result = runScript(
          stepNamed(SINCE).run,
          { gh: GH_FIXTURES },
          {
            FIX: fix,
            GH_REPO: 'owner/repo',
            GITHUB_RUN_ATTEMPT: attempt,
            GITHUB_WORKSPACE: dir,
            HEAD_REF: 'branch',
            HEAD_SHA: HEAD,
            PR_NUMBER: '7',
            RUNNER_TEMP: dir,
          }
        );
        const file = join(dir, '.since-last-review.diff');

        return {
          ...result,
          diff: existsSync(file) ? readFileSync(file, 'utf8') : undefined,
        };
      }
    );

  it('lists up to 100 runs, since gh lists 20 and cancelled runs would fill them', () => {
    expect(since([]).log).toContain('--limit 100');
  });

  // Renaming the job renames its check, so the step must follow it.
  it('looks for the Run Claude job by the name that the workflow has', () => {
    expect(stepNamed(SINCE).run).toContain(
      `select(.name == "${reviewJob().name}")`
    );
  });

  it('reviews the changes since the last green run that has Claude’s summary', () => {
    const { diff, log, outputs } = since([run(1, OLD, 'success')]);

    expect(outputs).toBe('scope=since\n');
    expect(diff).toBe('DIFF\n');
    expect(log).toContain(`repos/owner/repo/compare/${OLD}...${HEAD}`);
  });

  it('counts a red run whose Run Claude job succeeded: the review found open findings', () => {
    const { diff, outputs } = since([run(1, OLD, 'failure')]);

    expect(outputs).toBe('scope=since\n');
    expect(diff).toBe('DIFF\n');
  });

  it('skips a red run whose Run Claude job failed', () => {
    const { diff, outputs } = since([
      run(1, OLD, 'failure', { claude: 'failure' }),
    ]);

    expect({ diff, outputs }).toEqual({ diff: undefined, outputs: '' });
  });

  it('goes on to an older run when the newest is a Claude failure', () => {
    const { log, outputs } = since([
      run(2, OLD, 'failure', { claude: 'failure' }),
      run(1, OLDER, 'success'),
    ]);

    expect(outputs).toBe('scope=since\n');
    expect(log).toContain(`compare/${OLDER}...${HEAD}`);
  });

  it.each([
    ['one on the head commit', [run(1, HEAD, 'success')]],
    ['a cancelled run', [run(1, OLD, 'cancelled')]],
    ['a run with no summary', [run(1, OLD, 'success', { artifact: false })]],
  ])('does not use %s', (_, runs) => {
    expect(since(runs).outputs).toBe('');
  });

  it('reviews the whole PR on a re-run', () => {
    expect(since([run(1, OLD, 'success')], undefined, '2')).toMatchObject({
      diff: undefined,
      outputs: '',
    });
  });

  it('reviews the whole PR when a rebase dropped the reviewed commit', () => {
    expect(since([run(1, OLD, 'success')], [HEAD]).outputs).toBe('');
  });
});
