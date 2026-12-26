import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import type { Job } from '@ks/scripts/__tests__/types';

import { readWorkflow } from '@ks/scripts/__tests__/workflow-file';

// Plan C1684: a push by the bot that changes design/canvas/ starts the render. The render commit
// changes no path under design/canvas/, so it starts no second run. A `finish` job with a narrow
// token marks the PR ready, or comments.

type Workflow = {
  jobs: Record<string, Job>;
  on: {
    push?: { 'branches-ignore'?: string[]; paths?: string[] };
    workflow_dispatch?: unknown;
  };
};

const text = readWorkflow('design-agent-shots.yml');
const { jobs, on } = parse(text) as Workflow;

const stepsOf = (job: string) => jobs[job].steps ?? [];
const needsOf = (job: string) => [jobs[job].needs ?? []].flat();
const minted = (job: string) => stepsOf(job).find(step => step.id === 'bot');
const permissionsOf = (job: string) =>
  Object.entries(minted(job)?.with ?? {}).filter(([key]) =>
    key.startsWith('permission-')
  );

describe('the trigger', () => {
  it('starts on a push to a branch other than main that changes design/canvas/, and by hand', () => {
    expect(on.push?.['branches-ignore']).toEqual(['main']);
    expect(on.push?.paths).toEqual(['design/canvas/**']);
    expect(on).toHaveProperty('workflow_dispatch');
  });

  it('starts a push run only for the bot, and a run by hand always', () => {
    expect(jobs.setup.if).toBe(
      "${{ github.event_name == 'workflow_dispatch' || github.actor == vars.KINSCAPE_BOT_LOGIN }}"
    );
  });

  it('gates each job behind setup, so a push by a person runs none', () => {
    expect(needsOf('render')).toEqual(['setup']);
    expect(needsOf('commit')).toEqual(['render']);
    expect(needsOf('finish')).toContain('setup');
    expect(jobs.finish.if).toContain("needs.setup.result == 'success'");
  });

  it('still refuses main with the guard step', () => {
    expect(
      stepsOf('setup').some(step =>
        step.run?.includes('design-shots-ci.mts guard')
      )
    ).toBe(true);
  });
});

describe('the render commit', () => {
  const added = (script: string) =>
    [...script.matchAll(/git add -- (.+)/g)].flatMap(match =>
      match[1].split(/\s+/).map(path => path.replaceAll("'", ''))
    );
  const paths = stepsOf('commit').flatMap(step => added(step.run ?? ''));

  // A commit that changed design/canvas/ would start the workflow again.
  it('adds only snapshots, JPGs and card images, so it starts no second run', () => {
    expect(paths).toEqual([
      'design/*.jpg',
      'design/cards/*.png',
      'design/source/*.html',
    ]);
    expect(paths.filter(path => path.startsWith('design/canvas/'))).toEqual([]);
  });

  it('pushes to the ref of the run, never forced', () => {
    const run = stepsOf('commit')
      .map(step => step.run ?? '')
      .join('\n');

    expect(run).toContain('git push origin "HEAD:$REF"');
    expect(run).not.toMatch(/--force|\+HEAD| -f /);
  });
});

describe('the finish job', () => {
  it('runs after render and commit, but not in a cancelled run', () => {
    expect(needsOf('finish')).toEqual(['setup', 'render', 'commit']);
    expect(jobs.finish.if).toContain('!cancelled()');
  });

  it('runs the script of main with no saved credentials', () => {
    const checkout = stepsOf('finish').find(step =>
      step.uses?.startsWith('actions/checkout@')
    );

    expect(checkout?.with).toMatchObject({
      'persist-credentials': false,
      ref: 'main',
    });
    expect(
      stepsOf('finish').some(
        step =>
          step.run ===
          'node scripts/render-ready.mts "$BRANCH" "$RESULT" "$RUN_URL"'
      )
    ).toBe(true);
  });

  it('holds a token that writes pull requests and nothing else', () => {
    expect(permissionsOf('finish')).toEqual([
      ['permission-pull-requests', 'write'],
    ]);
  });

  it('mints the token right before the step that uses it', () => {
    const steps = stepsOf('finish');
    const mint = steps.findIndex(step => step.id === 'bot');

    expect(steps[mint + 1].env?.GH_TOKEN).toBe(
      '${{ steps.bot.outputs.token }}'
    );
  });

  it('passes the result as success only if render passed and commit passed or was skipped', () => {
    const env = stepsOf('finish').find(step =>
      step.run?.includes('render-ready')
    )?.env;

    expect(env?.RESULT).toBe(
      `\${{ needs.render.result == 'success' && contains(fromJSON('["success","skipped"]'), needs.commit.result) && 'success' || 'failure' }}`
    );
  });

  it('gives the branch, the repository and the run URL through env', () => {
    const env = stepsOf('finish').find(step =>
      step.run?.includes('render-ready')
    )?.env;

    expect(env).toMatchObject({
      BRANCH: '${{ github.ref_name }}',
      GH_REPO: '${{ github.repository }}',
      RUN_URL:
        '${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}',
    });
  });
});

describe('the render job', () => {
  it('holds no token that can write', () => {
    expect(minted('render')).toBeUndefined();
    expect(JSON.stringify(jobs.render)).not.toContain('steps.bot');
    expect(JSON.stringify(jobs.render)).not.toContain('secrets.');
  });

  it('keeps the workflow token read-only', () => {
    expect(parse(text)).toMatchObject({ permissions: { contents: 'read' } });
    expect(jobs.finish.permissions).toBeUndefined();
  });
});
