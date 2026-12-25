import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Step } from '@ks/scripts/__tests__/types';
import type { Gh } from '@ks/scripts/types.ts';

import { muteConsole } from '@ks/scripts/__tests__/console';
import { runJob } from '@ks/scripts/__tests__/run-job';
import { run } from '@ks/scripts/agent-stop.mts';

const REMOTE = 'a'.repeat(40);
const STARTED = 1_000_000;
const ENV = {
  CLAUDE_STARTED: String(STARTED),
  GH_REPO: 'owner/repo',
  KIND: 'build',
  OUTCOME: 'cancelled',
  REF: 'chore/C1-x',
  RUN_URL: 'https://github.com/owner/repo/actions/runs/1',
};

// A plan with two rows that CI builds, a hand-back row and a row that the build left unchanged.
const PLAN = [
  '## Files that change',
  '',
  '| File | Origin | New / changed | What |',
  '| --- | --- | --- | --- |',
  '| `one.ts` | planned | new | a |',
  '| `two.ts` | planned | new | b |',
  '| `.github/workflows/x.yml` | planned | changed | c |',
  '| ~~`three.ts`~~ | planned | changed | d |',
  '',
  '## Order of work',
].join('\n');

// A commit as `gh` gives it: a long subject is cut, and the body holds the rest of it.
type Commit = { messageBody: string; messageHeadline: string } | string;

const view = (
  commits: Commit[] = [],
  files: string[] = ['plans/chores/C1-x.md', 'one.ts']
) =>
  JSON.stringify({
    commits: commits.map(commit =>
      typeof commit === 'string' ? { messageHeadline: commit } : commit
    ),
    files: files.map(path => ({ path })),
  });

describe('run', () => {
  let gh: ReturnType<typeof vi.fn<Gh>>;
  let git: ReturnType<typeof vi.fn<(args: string[]) => string>>;
  const errors: string[] = [];

  muteConsole(errors);
  let pushed: string[][];

  // A fake git: `ahead` is the count that rev-list prints; `push` runs on a push.
  const fakeGit = (ahead: number, push: () => void = () => undefined) => {
    git = vi.fn((args: string[]) => {
      if (args[0] === 'ls-remote') {
        return `${REMOTE}\trefs/heads/chore/C1-x\n`;
      }

      if (args[0] === 'rev-list') {
        return `${ahead}\n`;
      }

      if (args[0] === 'log') {
        return 'build(C1): one.ts\nbuild(C1): two.ts\n';
      }

      if (args[0] === 'show') {
        return PLAN;
      }

      pushed.push(args);
      push();

      return '';
    });
  };
  const result = (
    env: Record<string, string | undefined> = ENV,
    now = STARTED + 60
  ) => run(['7'], env, gh, git, () => now);
  const comments = () =>
    gh.mock.calls.filter(([args]) => args[1] === 'comment');
  const body = () => comments()[0]?.[1] ?? '';

  beforeEach(() => {
    gh = vi.fn<Gh>(() => '');
    pushed = [];
    fakeGit(2);
  });

  describe.each(['fix', 'plan', 'respond', 'resolve'])('a %s run', kind => {
    it('pushes and comments nothing', () => {
      expect(result({ ...ENV, KIND: kind })).toBe(0);
      expect(pushed).toEqual([]);
      expect(gh).not.toHaveBeenCalled();
    });
  });

  describe('a build that succeeded', () => {
    it('pushes and comments nothing', () => {
      expect(result({ ...ENV, OUTCOME: 'success' })).toBe(0);
      expect(pushed).toEqual([]);
      expect(gh).not.toHaveBeenCalled();
    });
  });

  describe('a build that stopped with no commit to push', () => {
    it('pushes and comments nothing', () => {
      fakeGit(0);

      expect(result()).toBe(0);
      expect(pushed).toEqual([]);
      expect(gh).not.toHaveBeenCalled();
    });
  });

  describe('a build that stopped with commits', () => {
    it('pushes without force and comments once', () => {
      expect(result()).toBe(0);
      expect(pushed).toEqual([
        ['push', 'origin', 'HEAD:refs/heads/chore/C1-x'],
      ]);
      expect(comments()).toHaveLength(1);
      expect(comments()[0][0]).toEqual([
        'pr',
        'comment',
        '7',
        '--body-file',
        '-',
      ]);
    });

    it('counts commits from the remote head', () => {
      result();

      expect(git).toHaveBeenCalledWith([
        'rev-list',
        '--count',
        `${REMOTE}..HEAD`,
      ]);
    });

    it('names the outcome, the commits, the next step and the run', () => {
      result();

      expect(body()).toContain('cancelled');
      expect(body()).toContain('2 commits');
      expect(body()).toContain('build(C1): one.ts');
      expect(body()).toContain('build(C1): two.ts');
      expect(body()).toContain('Approve the plan again');
      expect(body()).toContain(`[Run](${ENV.RUN_URL})`);
    });

    describe('the last line', () => {
      const FINISH = 'Each row is built. Finish the PR in a local session.';
      const APPROVE = 'Approve the plan again to build the remaining rows.';
      // A git that pushes one commit with this subject.
      const pushing = (subject: string, plan = PLAN) => {
        const answers: Record<string, string> = {
          log: subject,
          'ls-remote': `${REMOTE}\trefs/heads/chore/C1-x`,
          'rev-list': '1',
          show: plan,
        };

        git.mockImplementation(args => answers[args[0]] ?? '');
      };
      const prView = (json: string) =>
        gh.mockImplementation(args => (args[1] === 'view' ? json : ''));

      it('asks for an approval when a row has no build commit', () => {
        pushing('build(C1): one.ts');
        prView(view(['build(C1): one.ts']));
        result();

        expect(body()).toContain(APPROVE);
        expect(body()).not.toContain(FINISH);
      });

      it('reads the PR and the plan from the head commit', () => {
        prView(view());
        result();

        expect(gh.mock.calls[0][0]).toEqual([
          'pr',
          'view',
          '7',
          '--json',
          'files,commits',
        ]);
        expect(git).toHaveBeenCalledWith(['show', 'HEAD:plans/chores/C1-x.md']);
      });

      it('says to finish in a local session when the subjects list each built row', () => {
        // The pushed subjects hold one.ts and two.ts: the hand-back and the unchanged rows need none.
        prView(view());
        result();

        expect(body()).toContain(FINISH);
        expect(body()).not.toContain(APPROVE);
      });

      it('counts a subject of an earlier build run', () => {
        pushing('build(C1): two.ts');
        prView(view(['build(C1): one.ts']));
        result();

        expect(body()).toContain(FINISH);
      });

      // `gh` cuts a long subject and starts the body with the rest of it.
      it('counts a subject that the headline of an earlier commit cuts', () => {
        pushing('fix(C1): a finding');
        prView(
          view([
            {
              messageBody: '…o.ts\n\nCo-Authored-By: a bot',
              messageHeadline: 'build(C1): one.ts, tw…',
            },
          ])
        );
        result();

        expect(body()).toContain(FINISH);
      });

      // The PR can change another plan, and `gh` can list it first.
      it('reads the plan that has the name of the branch', () => {
        prView(
          view(
            [],
            ['plans/TEMPLATE.md', 'plans/bugs/B2-y.md', 'plans/chores/C1-x.md']
          )
        );
        result();

        expect(git).toHaveBeenCalledWith(['show', 'HEAD:plans/chores/C1-x.md']);
        expect(body()).toContain(FINISH);
      });

      it('asks for an approval when the plan table names no path', () => {
        pushing('build(C1): one.ts', '# Plan with no table');
        prView(view());
        result();

        expect(body()).toContain(APPROVE);
      });

      it('does not count a path that only ends or starts like a row', () => {
        pushing('build(C1): anone.ts, two.tsx');
        prView(view());
        result();

        expect(body()).toContain(APPROVE);
      });

      // A plan row can give the end of a path, such as `__tests__/a.test.ts`.
      it('counts a row that names the end of a path', () => {
        pushing('build(C1): lib/one.ts, lib/two.ts');
        prView(view());
        result();

        expect(body()).toContain(FINISH);
      });

      it.each([
        ['the plan is not in the PR', view([], ['one.ts'])],
        ['the PR holds another plan only', view([], ['plans/TEMPLATE.md'])],
        ['the view is not JSON', 'nope'],
      ])('asks for an approval when %s', (_name, json) => {
        prView(json);
        result();

        expect(body()).toContain(APPROVE);
      });

      it('asks for an approval when the plan read fails', () => {
        prView(view());
        git.mockImplementation(args => {
          if (args[0] === 'show') {
            throw new Error('no plan');
          }

          return args[0] === 'ls-remote'
            ? `${REMOTE}\trefs/heads/chore/C1-x`
            : '2';
        });
        result();

        expect(body()).toContain(APPROVE);
      });
    });

    it('says "1 commit" for one commit', () => {
      fakeGit(1);
      result();

      expect(body()).toContain('1 commit');
      expect(body()).not.toContain('1 commits');
    });

    it('names the limit when Claude ran 45 minutes', () => {
      result(ENV, STARTED + 45 * 60);

      expect(body()).toContain('The run reached the 45-minute limit.');
    });

    it('leaves the limit out when Claude ran less', () => {
      result(ENV, STARTED + 45 * 60 - 1);

      expect(body()).not.toContain('45-minute');
    });

    it('leaves the run link out when RUN_URL is not https', () => {
      result({ ...ENV, RUN_URL: 'javascript:alert(1)' });

      expect(body()).not.toContain('[Run]');
    });

    it('leaves the limit out when the start time is missing', () => {
      result({ ...ENV, CLAUDE_STARTED: undefined });

      expect(body()).not.toContain('45-minute');
    });
  });

  describe('a push that fails', () => {
    it('comments the failure and exits 1', () => {
      fakeGit(2, () => {
        throw new Error('rejected');
      });

      expect(result()).toBe(1);
      expect(body()).toContain('The push failed');
      expect(body()).toContain('rejected');
      expect(errors.join()).toContain('rejected');
    });

    it('still exits 1 when the comment fails too', () => {
      fakeGit(2, () => {
        throw new Error('rejected');
      });
      gh.mockImplementation(() => {
        throw new Error('no comment');
      });

      expect(result()).toBe(1);
      expect(errors.join()).toContain('no comment');
    });
  });

  describe('a remote head that git cannot read', () => {
    it('comments the failure and exits 1', () => {
      git = vi.fn(() => {
        throw new Error('no remote');
      });

      expect(result()).toBe(1);
      expect(body()).toContain('no remote');
    });
  });

  describe('a branch that the remote lacks', () => {
    it('pushes and comments nothing', () => {
      git = vi.fn(() => '');

      expect(result()).toBe(0);
      expect(git).toHaveBeenCalledTimes(1);
      expect(gh).not.toHaveBeenCalled();
    });
  });

  describe('a stop with no outcome and no run link', () => {
    it('comments with empty values', () => {
      expect(result({ ...ENV, OUTCOME: undefined, RUN_URL: undefined })).toBe(
        0
      );
      expect(body()).not.toContain('[Run]');
    });
  });

  describe('bad input', () => {
    it('rejects a missing PR number and a missing environment', () => {
      expect(run([], {}, gh, git, () => STARTED)).toBe(1);
      expect(errors.join()).toContain('Usage');
    });

    it.each([
      ['a PR number', ['x'], ENV],
      ['a repository', ['7'], { ...ENV, GH_REPO: 'nope' }],
      ['a branch', ['7'], { ...ENV, REF: '--force' }],
    ])('rejects %s', (_name, args, env) => {
      expect(run(args, env, gh, git, () => STARTED)).toBe(1);
      expect(errors.join()).toContain('Usage');
      expect(pushed).toEqual([]);
    });
  });
});

const workflow = runJob;

describe('claude-run.yml, job run', () => {
  const step = (name: string) => {
    const found = workflow().steps.find(each => each.name === name);

    expect(found, `needs a step "${name}"`).toBeDefined();

    return found as Step;
  };
  const index = (name: string) =>
    workflow().steps.findIndex(each => each.name === name);

  it('stops the job at 50 minutes and Claude at 45', () => {
    expect(workflow()['timeout-minutes']).toBe(50);
    expect(step('Run Claude Code')['timeout-minutes']).toBe(45);
  });

  it('notes the Claude start time right before Claude runs', () => {
    expect(index('Note the Claude start time')).toBe(
      index('Run Claude Code') - 1
    );
    expect(step('Note the Claude start time').run).toContain(
      'CLAUDE_STARTED=$(date +%s)'
    );
  });

  it('fetches the stop script from main, then pushes, before the working comment and the safety net', () => {
    const fetch = step('Fetch the stop script');

    expect(fetch.uses).toBeUndefined();
    expect(fetch.env).toMatchObject({
      GH_TOKEN: '${{ steps.bot.outputs.token }}',
    });
    expect(fetch.run).toContain('git fetch --depth=1 origin main');
    expect(fetch.run).toContain(
      'git archive FETCH_HEAD scripts lib/design package.json | tar -x -C .agent-main'
    );
    expect(index('Run Claude Code')).toBeLessThan(
      index('Fetch the stop script')
    );
    expect(index('Fetch the stop script')).toBeLessThan(
      index('Push a stopped build')
    );
    expect(index('Push a stopped build')).toBeLessThan(
      index('Remove the working comment')
    );
    expect(index('Push a stopped build')).toBeLessThan(
      index('If Claude left no comment, post one')
    );
  });

  it('runs the script with the bot token and the Claude outcome', () => {
    const push = step('Push a stopped build');

    expect(push.run).toContain('gh auth setup-git');
    expect(push.run).toContain(
      'node .agent-main/scripts/agent-stop.mts "$THREAD"'
    );
    expect(push.env).toMatchObject({
      GH_REPO: '${{ github.repository }}',
      GH_TOKEN: '${{ steps.bot.outputs.token }}',
      KIND: "${{ inputs.kind || inputs.plan && 'plan' || 'build' }}",
      OUTCOME: '${{ steps.claude.outcome }}',
      REF: '${{ inputs.ref }}',
      RUN_URL:
        '${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}',
    });
  });

  it.each(['Fetch the stop script', 'Push a stopped build'])(
    'runs "%s" after a stopped build only',
    name => {
      const condition = step(name).if ?? '';

      expect(condition).toContain('always()');
      expect(condition).toContain("inputs.kind == ''");
      expect(condition).toContain('!inputs.plan');
      expect(condition).toContain("steps.claude.outcome != 'success'");
      expect(condition).toContain("steps.claude.outcome != 'skipped'");
    }
  );
});

describe('build.md, step 3', () => {
  const text = readFileSync('.github/agent/build.md', 'utf8');
  const stepThree = text.slice(text.indexOf('\n3. '), text.indexOf('\n4. '));

  it('skips the rows that a commit subject of an earlier build lists', () => {
    expect(stepThree).toContain('gh pr view <n> --json commits');
    expect(stepThree).toContain(
      'Skip each row whose path a `build(<id>)` commit subject lists.'
    );
  });

  it('names each row in its commit, and both paths of a component and its test', () => {
    expect(stepThree).toContain('`build(<id>): <row path>`');
    expect(stepThree).toContain(
      'List both paths in its subject: `build(<id>): <component path>, <test path>`.'
    );
    expect(stepThree).toContain(
      '[missing-components rule](../../.claude/rules/topics/scope.md#missing-components)'
    );
    expect(stepThree).not.toContain(
      'Commit a component and its test in one commit.'
    );
  });

  it('commits each row, does not push between rows, and pushes once after the checks', () => {
    expect(stepThree).toContain('Do not push between rows.');
    expect(stepThree).toContain(
      'Push once, after the last checks, whether they pass or fail.'
    );
    expect(stepThree).not.toContain('Push before the last checks');
  });

  it('leaves the plan table as approved', () => {
    expect(stepThree).toContain('A row commit does not mark the plan table.');
  });
});
