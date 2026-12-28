import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { runScript } from '@ks/scripts/__tests__/run-script';

const read = (file: string) =>
  readFileSync(join(process.cwd(), '.github/workflows', file), 'utf8');

// Agent mode posts nothing until Claude does, so each run puts a "Working" comment on its thread,
// and removes the comment when it ends. The comment must go before any step that counts
// or edits the bot's comments, or that step would take it for Claude's.
describe('the working signal', () => {
  it.each([
    [
      'claude-run.yml',
      'Run Claude Code',
      'If Claude left no comment, post one',
    ],
    ['claude-code-review.yml', 'Run Claude Code', 'Report a missing review'],
  ])('in %s starts before Claude and ends before %s', (file, run, after) => {
    const workflow = read(file);
    const at = (name: string) => workflow.indexOf(`- name: ${name}`);
    const start = /- name: Show that the (run|review) started/.exec(workflow);

    expect(start, `${file} needs a step that shows the run started`).not.toBe(
      null
    );
    expect(start?.index).toBeLessThan(at(run));
    expect(at(run)).toBeLessThan(at('Remove the working comment'));
    expect(at('Remove the working comment')).toBeLessThan(at(after));
  });

  // Tag mode, which a respond run uses, posts its own comment; a second one would double it.
  it('in claude-run.yml is not shown on a respond run', () => {
    const { jobs } = parse(read('claude-run.yml')) as {
      jobs: Record<string, { steps: { if?: string; name?: string }[] }>;
    };
    const start = jobs.run.steps.find(
      step => step.name === 'Show that the run started'
    );

    expect(start?.if).toBe("inputs.kind != 'respond'");
  });

  it.each([
    ['Show that the run started', 'claude-run.yml'],
    ['Show that the review started', 'claude-code-review.yml'],
  ])('%s adds no reaction to a body', (name, file) => {
    const workflow = read(file);
    const from = workflow.indexOf(`- name: ${name}`);
    const step = workflow.slice(from, workflow.indexOf('- name:', from + 1));

    expect(from).toBeGreaterThan(-1);
    expect(step).not.toContain('reactions');
  });

  describe('the respond step of claude-run.yml', () => {
    type Step = {
      'continue-on-error'?: boolean;
      if?: string;
      name?: string;
      run?: string;
    };
    const { jobs } = parse(read('claude-run.yml')) as {
      jobs: Record<string, { steps: Step[] }>;
    };
    const steps = jobs.run.steps;
    const index = (name: string) => steps.findIndex(s => s.name === name);
    const respond = steps[index('Show that the respond run started')];
    const fake = 'echo "$@" >> "$LOG"';
    const react = (env: Record<string, string>) =>
      runScript(
        respond?.run,
        { gh: fake },
        { GH_REPO: 'owner/repo', THREAD: '42', ...env },
        ['-e', '-o', 'pipefail']
      );

    it('runs only on a respond run, and a failure does not fail the run', () => {
      expect(respond?.if).toBe("inputs.kind == 'respond'");
      expect(respond?.['continue-on-error']).toBe(true);
    });

    it('comes after the bot token and before the workspace', () => {
      expect(index('Show that the respond run started')).toBeGreaterThan(
        index("Create the bot's token")
      );
      expect(index('Show that the respond run started')).toBeLessThan(
        index('Prepare the workspace')
      );
    });

    it.each([
      ['issue_comment', 'repos/owner/repo/issues/comments/7/reactions'],
      [
        'pull_request_review_comment',
        'repos/owner/repo/pulls/comments/7/reactions',
      ],
      ['issues', 'repos/owner/repo/issues/42/reactions'],
    ])('on %s reacts with eyes on its own endpoint', (event, endpoint) => {
      const { log, status } = react({ COMMENT_ID: '7', EVENT: event });

      expect(status).toBe(0);
      expect(log).toContain(endpoint);
      expect(log).toContain('content=eyes');
    });

    it('on pull_request_review reacts on the review node id', () => {
      const { log, status } = react({
        EVENT: 'pull_request_review',
        REVIEW_ID: 'PRR_node',
      });

      expect(status).toBe(0);
      expect(log).toContain('graphql');
      expect(log).toContain('PRR_node');
    });

    it('on another event calls nothing', () => {
      const { log, status } = react({ COMMENT_ID: '7', EVENT: 'push' });

      expect(status).toBe(0);
      expect(log).toBe('');
    });
  });

  it.each(['claude-run.yml', 'claude-code-review.yml'])(
    'in %s never fails the run and removes the comment even after a failure',
    file => {
      const workflow = read(file);
      const step = (name: string) =>
        workflow.slice(
          workflow.indexOf(`- name: ${name}`),
          workflow.indexOf('- name:', workflow.indexOf(`- name: ${name}`) + 1)
        );

      expect(step('Remove the working comment')).toContain('if: always()');
      expect(step('Remove the working comment')).toContain(
        'continue-on-error: true'
      );
      expect(
        step(
          file === 'claude-run.yml'
            ? 'Show that the run started'
            : 'Show that the review started'
        )
      ).toContain('continue-on-error: true');
    }
  );
});
