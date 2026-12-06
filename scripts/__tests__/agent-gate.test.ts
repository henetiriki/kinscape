import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

import { run } from '@ks/scripts/agent-gate.mts';

const ENV = { GH_REPO: 'owner/repo' };

type World = {
  // issue number -> its "blocked by" issues
  blockers?: Record<number, { number: number; state: string }[]>;
  // PR number -> the issues it closes
  closes?: Record<number, number[]>;
  // The issue or PR as it is now; a plan-ready open issue and an open draft plan PR by default.
  // `type` is the issue Type: "Spec" by default, null for an untyped issue.
  issue?: { labels?: string[]; state?: string; type?: null | string };
  openPrs?: { closingIssuesReferences: { number: number }[]; number: number }[];
  // A draft plan PR by default; `labels` is read by a fix gate and defaults to the fix-review label.
  pr?: {
    isDraft?: boolean;
    labels?: string[];
    state?: string;
    title?: string;
  };
};

describe('run', () => {
  let gh: ReturnType<typeof vi.fn<Gh>>;
  let write: ReturnType<typeof vi.fn<(line: string) => void>>;
  let summary: ReturnType<typeof vi.fn<(markdown: string) => void>>;

  const fakeGh = ({
    blockers = {},
    closes = {},
    issue = {},
    openPrs = [],
    pr = {},
  }: World) => {
    gh = vi.fn<Gh>(args => {
      if (args[0] === 'api') {
        const number = Number(/issues\/(\d+)\//.exec(args[1])?.[1]);

        return JSON.stringify(blockers[number] ?? []);
      }

      if (args[0] === 'issue' && args[1] === 'view') {
        return JSON.stringify({
          issueType:
            issue.type === null ? null : { name: issue.type ?? 'Spec' },
          labels: (issue.labels ?? ['status: ready-for-agent']).map(name => ({
            name,
          })),
          state: issue.state ?? 'OPEN',
        });
      }

      if (args[0] === 'pr' && args[1] === 'list') {
        return JSON.stringify(openPrs);
      }

      if (args[0] === 'pr' && args[1] === 'view') {
        if (args.includes('state,isDraft,labels')) {
          return JSON.stringify({
            isDraft: pr.isDraft ?? false,
            labels: (pr.labels ?? ['fix-review']).map(name => ({ name })),
            state: pr.state ?? 'OPEN',
          });
        }

        return args.includes('state,isDraft,title')
          ? JSON.stringify({
              isDraft: pr.isDraft ?? true,
              state: pr.state ?? 'OPEN',
              title: pr.title ?? 'DM.1: A plan (plan)',
            })
          : JSON.stringify({
              closingIssuesReferences: (closes[Number(args[2])] ?? []).map(
                number => ({ number })
              ),
            });
      }

      return '';
    });
  };

  const posted = () => gh.mock.calls.filter(([args]) => args[1] === 'comment');
  const edited = () =>
    gh.mock.calls.filter(([args]) => args[0] === 'issue' && args[1] === 'edit');

  beforeEach(() => {
    write = vi.fn();
    summary = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('usage', () => {
    it.each([
      [[], ENV],
      [['plan'], ENV],
      [['deploy', '5'], ENV],
      [['plan', '0'], ENV],
      [['plan', '5x'], ENV],
      [['fix', '5x'], ENV],
      [['plan', '5'], {}],
      [['plan', '5'], { GH_REPO: 'no-slash' }],
    ])('rejects %j with env %j', (args, env) => {
      fakeGh({});

      expect(run(args, env, gh, write, summary)).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('Usage')
      );
      expect(gh).not.toHaveBeenCalled();
      expect(write).not.toHaveBeenCalled();
    });
  });

  describe('what it reports', () => {
    const logged = () =>
      vi.mocked(console.log).mock.calls.map(([line]) => String(line));

    it('lists what a plan gate checked, in the log and on the run page', () => {
      fakeGh({});
      run(['plan', '5'], ENV, gh, write, summary);

      expect(logged()).toEqual([
        '#5 is open and has `status: ready-for-agent`.',
        'Open PRs that close #5: none.',
        'Open issues #5 is blocked by: none.',
        'Go.',
      ]);
      expect(summary).toHaveBeenCalledTimes(1);
      expect(summary.mock.calls[0][0]).toBe(
        [
          '### Gate: go (plan #5)',
          '',
          '- #5 is open and has `status: ready-for-agent`.',
          '- Open PRs that close #5: none.',
          '- Open issues #5 is blocked by: none.',
        ].join('\n')
      );
    });

    it('puts the stop reason on the run page under a stopped heading', () => {
      fakeGh({ blockers: { 5: [{ number: 2, state: 'open' }] } });
      run(['plan', '5'], ENV, gh, write, summary);

      const page = summary.mock.calls[0][0];

      expect(page).toMatch(/^### Gate: stopped \(plan #5\)\n/);
      expect(page).toContain('- Stopped: It is blocked by #2, still open.');
      expect(page).not.toContain('Go.');
    });

    it('names the PRs and blockers that stopped a plan', () => {
      fakeGh({
        blockers: { 5: [{ number: 2, state: 'open' }] },
        openPrs: [{ closingIssuesReferences: [{ number: 5 }], number: 41 }],
      });
      run(['plan', '5'], ENV, gh, write, summary);

      expect(logged()).toContain('Open PRs that close #5: #41.');
      expect(logged()).toContain('Open issues #5 is blocked by: #2.');
      expect(logged().at(-1)).toContain('Stopped: PR #41 is already open');
    });

    it('says what a build gate checked', () => {
      fakeGh({
        blockers: { 7: [{ number: 2, state: 'open' }] },
        closes: { 50: [7] },
      });
      run(['build', '50'], ENV, gh, write, summary);

      expect(logged()).toEqual([
        'PR #50 is an open draft whose title ends "(plan)".',
        'Issues PR #50 closes: #7. Open issues they are blocked by: #2.',
        'Stopped: The Spec this PR closes is blocked by #2, still open.',
      ]);
    });

    it('says plainly when a PR closes nothing, so nothing could be checked', () => {
      fakeGh({ closes: { 50: [] } });

      expect(run(['build', '50'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=true');
      expect(logged()).toContain(
        'PR #50 closes no issue, so there is no Spec to check for blockers (a plan PR needs "Closes #<issue>" in its body).'
      );
    });

    it('reports a quiet stop on the run page too', () => {
      fakeGh({ issue: { state: 'CLOSED' } });
      run(['plan', '5'], ENV, gh, write, summary);

      expect(summary.mock.calls[0][0]).toContain(
        '- Stopped quietly: the issue is closed.'
      );
    });

    it('names a build and its PR in the heading, even on a quiet stop', () => {
      fakeGh({ pr: { state: 'CLOSED' } });
      run(['build', '50'], ENV, gh, write, summary);

      expect(summary.mock.calls[0][0]).toMatch(
        /^### Gate: stopped \(build #50\)\n/
      );
    });

    it('writes nothing for a usage error', () => {
      fakeGh({});
      run([], ENV, gh, write, summary);

      expect(summary).not.toHaveBeenCalled();
    });
  });

  describe('a stale event', () => {
    const quiet = (args: string[], world: World, reason: string) => {
      fakeGh({
        ...world,
        blockers: { 5: [{ number: 2, state: 'open' }] },
        openPrs: [{ closingIssuesReferences: [{ number: 5 }], number: 41 }],
      });

      const code = run(args, ENV, gh, write, summary);

      expect(write).toHaveBeenCalledWith('go=false');
      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining(`Stopped quietly: ${reason}`)
      );
      // Nothing to tell anyone, and no reason to look further.
      expect(posted()).toHaveLength(0);
      expect(edited()).toHaveLength(0);
      expect(gh.mock.calls.map(([call]) => call[0])).not.toContain('api');

      return code;
    };

    it('stops a plan quietly when the issue is closed', () => {
      expect(
        quiet(
          ['plan', '5'],
          { issue: { state: 'CLOSED' } },
          'the issue is closed'
        )
      ).toBe(0);
    });

    it('stops a plan quietly when the label is gone', () => {
      expect(
        quiet(
          ['plan', '5'],
          { issue: { labels: ['status: blocked'] } },
          'the issue no longer has `status: ready-for-agent`'
        )
      ).toBe(0);
    });

    it.each([
      ['an Intent', 'Intent'],
      ['untyped', null],
    ])('stops a plan quietly when the issue is %s', (_label, type) => {
      expect(
        quiet(
          ['plan', '5'],
          { issue: { type } },
          'the issue is not a Spec, Bug or Chore'
        )
      ).toBe(0);
    });

    it('stops a build quietly when the PR is not open', () => {
      expect(
        quiet(
          ['build', '50'],
          { pr: { state: 'MERGED' } },
          'the PR is not open'
        )
      ).toBe(0);
    });

    it.each([
      ['no longer a draft', { isDraft: false }],
      ['no longer a plan title', { title: 'DM.1: A plan' }],
    ])('stops a build quietly when the PR is %s', (_label, pr) => {
      expect(
        quiet(['build', '50'], { pr }, 'the PR is no longer a draft plan PR')
      ).toBe(0);
    });

    it('stops a fix quietly when the PR is not open', () => {
      expect(
        quiet(['fix', '50'], { pr: { state: 'MERGED' } }, 'the PR is not open')
      ).toBe(0);
    });

    it('stops a fix quietly when the PR is a draft', () => {
      expect(
        quiet(['fix', '50'], { pr: { isDraft: true } }, 'the PR is a draft')
      ).toBe(0);
    });

    it('stops a fix quietly when the label is gone', () => {
      expect(
        quiet(
          ['fix', '50'],
          { pr: { labels: ['hand-back'] } },
          'the PR no longer has the `fix-review` label'
        )
      ).toBe(0);
    });

    it('stops a resolve quietly when the PR is not open', () => {
      expect(
        quiet(
          ['resolve', '50'],
          { pr: { labels: ['resolve-conflict'], state: 'MERGED' } },
          'the PR is not open'
        )
      ).toBe(0);
    });

    it('stops a resolve quietly when the label is gone', () => {
      expect(
        quiet(
          ['resolve', '50'],
          { pr: { labels: ['fix-review'] } },
          'the PR no longer has the `resolve-conflict` label'
        )
      ).toBe(0);
    });

    it('reads the issue and the PR as they are now', () => {
      fakeGh({});
      run(['plan', '5'], ENV, gh, write, summary);
      run(['build', '50'], ENV, gh, write, summary);
      run(['fix', '50'], ENV, gh, write, summary);

      expect(gh).toHaveBeenCalledWith([
        'pr',
        'view',
        '50',
        '--json',
        'state,isDraft,labels',
      ]);
      expect(gh).toHaveBeenCalledWith([
        'issue',
        'view',
        '5',
        '--json',
        'state,labels,issueType',
      ]);
      expect(gh).toHaveBeenCalledWith([
        'pr',
        'view',
        '50',
        '--json',
        'state,isDraft,title',
      ]);
    });
  });

  describe('plan', () => {
    it('goes ahead with no open PR and no blockers', () => {
      fakeGh({
        blockers: { 5: [{ number: 2, state: 'closed' }] },
        openPrs: [{ closingIssuesReferences: [{ number: 9 }], number: 40 }],
      });

      expect(run(['plan', '5'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=true');
      expect(posted()).toHaveLength(0);
      expect(edited()).toHaveLength(0);
    });

    it.each(['Spec', 'Bug', 'Chore'])('goes ahead for a %s', type => {
      fakeGh({ issue: { type } });

      expect(run(['plan', '5'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=true');
    });

    it('asks for the open PRs and the blockers of the issue', () => {
      fakeGh({});
      run(['plan', '5'], ENV, gh, write, summary);

      expect(gh).toHaveBeenCalledWith([
        'pr',
        'list',
        '--state',
        'open',
        '--limit',
        '200',
        '--json',
        'number,closingIssuesReferences',
      ]);
      expect(gh).toHaveBeenCalledWith([
        'api',
        'repos/owner/repo/issues/5/dependencies/blocked_by',
      ]);
    });

    it('stops when an open PR already closes the issue', () => {
      fakeGh({
        openPrs: [
          { closingIssuesReferences: [{ number: 5 }], number: 41 },
          { closingIssuesReferences: [{ number: 9 }], number: 42 },
        ],
      });

      expect(run(['plan', '5'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=false');

      const [args, input] = posted()[0];

      expect(args).toEqual(['issue', 'comment', '5', '--body-file', '-']);
      expect(input).toContain('Not planned yet:');
      expect(input).toContain('PR #41 is already open for this issue.');
      expect(input).not.toContain('#42');
    });

    it('keeps the label when only an open PR stops it, so a repeated label event does not mark a planned Spec blocked', () => {
      fakeGh({
        openPrs: [{ closingIssuesReferences: [{ number: 5 }], number: 41 }],
      });
      run(['plan', '5'], ENV, gh, write, summary);

      expect(edited()).toHaveLength(0);
      expect(posted()[0][1]).not.toContain('`status: blocked`');
    });

    it('stops while an issue it is blocked by is open, and hands the Spec back', () => {
      fakeGh({
        blockers: {
          5: [
            { number: 2, state: 'open' },
            { number: 3, state: 'closed' },
            { number: 4, state: 'open' },
          ],
        },
      });
      run(['plan', '5'], ENV, gh, write, summary);

      expect(write).toHaveBeenCalledWith('go=false');
      expect(posted()[0][1]).toContain('It is blocked by #2, #4, still open.');
      expect(posted()[0][1]).toContain('The label is now `status: blocked`.');
      expect(edited()[0][0]).toEqual([
        'issue',
        'edit',
        '5',
        '--remove-label',
        'status: ready-for-agent',
        '--add-label',
        'status: blocked',
      ]);
    });

    it('gives both reasons when both apply', () => {
      fakeGh({
        blockers: { 5: [{ number: 2, state: 'open' }] },
        openPrs: [{ closingIssuesReferences: [{ number: 5 }], number: 41 }],
      });
      run(['plan', '5'], ENV, gh, write, summary);

      const input = posted()[0][1] as string;

      expect(input).toContain('- PR #41');
      expect(input).toContain('- It is blocked by #2');
      // The blocker is a real reason to hand the Spec back.
      expect(edited()).toHaveLength(1);
    });
  });

  describe('the run link', () => {
    const blocked: World = {
      blockers: { 5: [{ number: 2, state: 'open' }] },
    };
    const RUN = 'https://github.com/owner/repo/actions/runs/123';

    it('ends the stop comment with a link to the run', () => {
      fakeGh(blocked);
      run(['plan', '5'], { ...ENV, RUN_URL: RUN }, gh, write, summary);

      expect((posted()[0][1] as string).endsWith(`\n\n[Run](${RUN})`)).toBe(
        true
      );
    });

    it.each([undefined, '', 'not a url', 'http://example.com/run', `${RUN} x`])(
      'leaves the link out for RUN_URL %j',
      runUrl => {
        fakeGh(blocked);
        run(['plan', '5'], { ...ENV, RUN_URL: runUrl }, gh, write, summary);

        expect(posted()[0][1]).not.toContain('[Run]');
      }
    );
  });

  describe('fix', () => {
    it('goes ahead for an open, ready PR with the label, and says so', () => {
      fakeGh({});

      expect(run(['fix', '50'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=true');
      expect(vi.mocked(console.log).mock.calls.map(([line]) => line)).toEqual([
        'PR #50 is open, is not a draft and has the `fix-review` label.',
        'Go.',
      ]);
      expect(summary.mock.calls[0][0]).toMatch(/^### Gate: go \(fix #50\)\n/);
    });

    // A fix touches code the PR already has; a Spec's blockers decide when it is built, not fixed.
    it('checks no blocker and comments nothing', () => {
      fakeGh({
        blockers: { 7: [{ number: 2, state: 'open' }] },
        closes: { 50: [7] },
      });
      run(['fix', '50'], ENV, gh, write, summary);

      expect(write).toHaveBeenCalledWith('go=true');
      expect(gh.mock.calls.map(([call]) => call[0])).not.toContain('api');
      expect(posted()).toHaveLength(0);
      expect(edited()).toHaveLength(0);
    });
  });

  describe('resolve', () => {
    it('goes ahead for an open PR with the label, a draft too, and says so', () => {
      fakeGh({ pr: { isDraft: true, labels: ['resolve-conflict'] } });

      expect(run(['resolve', '50'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=true');
      expect(vi.mocked(console.log).mock.calls.map(([line]) => line)).toEqual([
        'PR #50 is open and has the `resolve-conflict` label.',
        'Go.',
      ]);
      expect(summary.mock.calls[0][0]).toMatch(
        /^### Gate: go \(resolve #50\)\n/
      );
    });

    // A merge from main changes no plan, so a Spec's blockers don't hold it.
    it('checks no blocker and comments nothing', () => {
      fakeGh({
        blockers: { 7: [{ number: 2, state: 'open' }] },
        closes: { 50: [7] },
        pr: { labels: ['resolve-conflict'] },
      });
      run(['resolve', '50'], ENV, gh, write, summary);

      expect(write).toHaveBeenCalledWith('go=true');
      expect(gh.mock.calls.map(([call]) => call[0])).not.toContain('api');
      expect(posted()).toHaveLength(0);
      expect(edited()).toHaveLength(0);
    });
  });

  describe('build', () => {
    it('goes ahead when the Spec it closes has no open blocker', () => {
      fakeGh({
        blockers: { 7: [{ number: 2, state: 'closed' }] },
        closes: { 50: [7] },
      });

      expect(run(['build', '50'], ENV, gh, write, summary)).toBe(0);
      expect(write).toHaveBeenCalledWith('go=true');
      expect(posted()).toHaveLength(0);
    });

    it('goes ahead when the PR closes no issue', () => {
      fakeGh({ closes: { 50: [] } });
      run(['build', '50'], ENV, gh, write, summary);

      expect(write).toHaveBeenCalledWith('go=true');
    });

    it('stops while a Spec the PR closes is blocked, naming each blocker once', () => {
      fakeGh({
        blockers: {
          7: [{ number: 2, state: 'open' }],
          8: [
            { number: 2, state: 'open' },
            { number: 3, state: 'open' },
          ],
        },
        closes: { 50: [7, 8] },
      });
      run(['build', '50'], ENV, gh, write, summary);

      expect(write).toHaveBeenCalledWith('go=false');

      const [args, input] = posted()[0];

      expect(args).toEqual(['issue', 'comment', '50', '--body-file', '-']);
      expect(input).toContain('Not built yet:');
      expect(input).toContain(
        'The Spec this PR closes is blocked by #2, #3, still open.'
      );
      expect(input).toContain('Approve the plan again');
      expect(edited()).toHaveLength(0);
    });
  });
});
