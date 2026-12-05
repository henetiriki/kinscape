import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (file: string) =>
  readFileSync(join(root, '.github/workflows', file), 'utf8');

// The workflows write "A draft plan PR that an approver approved" four times: in the `run-name` and the job's
// `if:` of claude-respond.yml (which skips it) and of claude-build.yml (which runs on it). The title can't
// see job results, so the copies can't share a variable; this keeps them from drifting.
const PLAN_PR =
  /github\.event\.review\.state == 'approved'[\s\S]*?endsWith\(github\.event\.pull_request\.title, '\(plan\)'\)/g;

// claude-respond.yml's two copies also share the bot check (which fails closed while the bot variable is
// unset) and the `@claude` mention around it.
const WHOLE =
  /vars\.KINSCAPE_BOT_LOGIN != ''[\s\S]*?github\.actor != vars\.KINSCAPE_BOT_LOGIN[\s\S]*?'@claude'\)/g;

// claude-plan.yml's `run-name` and plan job's `if:` share the label check and the owner check, and
// each ends there: `format('Plan…` follows in the `run-name`, `uses:` in the job. A trailing `||`
// leaves fewer than two matches.
const START =
  /github\.event\.issue\.state == 'open'[\s\S]*?github\.actor == github\.repository_owner(?=\s*(?:&&\s*format\('Plan|uses:))/g;

const copies = (file: string, pattern: RegExp) =>
  (read(file).match(pattern) ?? []).map(copy => copy.replace(/\s+/g, ' '));

describe('the plan-PR condition', () => {
  const [reference] = copies('claude-build.yml', PLAN_PR);

  it('is written in the run-name and the job of claude-build.yml', () => {
    expect(reference).toBeDefined();
    expect(copies('claude-build.yml', PLAN_PR)).toHaveLength(2);
  });

  // An approver is the OWNER, or a MEMBER or COLLABORATOR in KINSCAPE_APPROVERS. The commas on each
  // side match a whole login, so `approver-bot2` does not match `approver-bot`, and an unset variable
  // gives `,,`, which matches no login.
  it('reads KINSCAPE_APPROVERS as whole logins between commas', () => {
    expect(reference).toContain(
      "(github.event.review.author_association == 'OWNER' || contains(fromJSON('[\"MEMBER\",\"COLLABORATOR\"]'), github.event.review.author_association) && contains(format(',{0},', vars.KINSCAPE_APPROVERS), format(',{0},', github.event.review.user.login)))"
    );
  });

  it.each(['claude-respond.yml', 'claude-build.yml'])(
    'is the same in both copies in %s',
    file => {
      expect(
        copies(file, PLAN_PR),
        `${file} has two copies of the plan-PR condition (run-name and job \`if:\`); each must match claude-build.yml's`
      ).toEqual([reference, reference]);
    }
  );

  it('is the same in the whole run-name and job condition of claude-respond.yml', () => {
    const [runName, job] = copies('claude-respond.yml', WHOLE);

    expect(
      copies('claude-respond.yml', WHOLE),
      'claude-respond.yml needs the run-name and the job `if:` to share one condition, from the bot check to `@claude`'
    ).toHaveLength(2);
    expect(job).toBe(runName);
  });
});

describe('the plan-start condition', () => {
  it('is the same in the run-name and the job of claude-plan.yml, and ends with the owner check', () => {
    const [runName, job] = copies('claude-plan.yml', START);

    expect(
      copies('claude-plan.yml', START),
      'claude-plan.yml needs the run-name and the plan job `if:` to share one condition, ending with `github.actor == github.repository_owner`'
    ).toHaveLength(2);
    expect(job).toBe(runName);
  });
});
