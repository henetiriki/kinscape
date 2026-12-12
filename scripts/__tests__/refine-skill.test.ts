import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) =>
  readFileSync(join(process.cwd(), '.claude/skills/refine', file), 'utf8');

// The text of numbered item n, up to the next item.
const item = (text: string, n: number) => {
  const start = text.indexOf(`\n${n}. `);
  const end = text.indexOf(`\n${n + 1}. `, start);

  expect(start).toBeGreaterThan(-1);

  return text.slice(start, end === -1 ? undefined : end);
};

describe('/refine skill text', () => {
  const skill = read('SKILL.md');

  it('checks the model before the mode list', () => {
    const model = skill.indexOf('/model opus');

    expect(model).toBeGreaterThan(-1);
    expect(model).toBeLessThan(skill.indexOf('The argument picks the mode'));
    expect(skill).toContain('/effort high');
  });

  it('makes the copy of main after the model check, before the mode list', () => {
    const start = skill.indexOf('(main-copy.md#start)');

    expect(start).toBeGreaterThan(skill.indexOf('/model opus'));
    expect(start).toBeLessThan(skill.indexOf('The argument picks the mode'));
  });

  it('runs the Spec checks in step 8, before filing', () => {
    const step = skill.indexOf('8. **Spec checks.**');
    const text = skill.slice(step, skill.indexOf('## Rules for every mode'));

    expect(step).toBeGreaterThan(skill.indexOf('7. **Check round.**'));

    for (const mode of ['`intent <number>`', '`spec`', '`chore`', '`bug`']) {
      expect(text).toContain(mode);
    }

    expect(text).toContain('git fetch origin main');
    expect(text).toContain('(main-copy.md#step-8)');
    expect(text).toContain('against the copy');
    expect(text).toContain('spec-checks.md');
    expect(text).toContain('Q<m>');
    expect(skill.indexOf('After step 8')).toBeGreaterThan(step);
    expect(skill.indexOf('After step 8')).toBeGreaterThan(
      skill.indexOf('## Filing with gh')
    );
  });

  it('tells a Chore to write each settled edge as one Constraints line', () => {
    expect(read('chore.md')).toContain(
      'write each edge that the interview settles as one line in Constraints'
    );
  });

  it('writes the Estimate as the Size check counts, tests included', () => {
    const spec = read('spec.md');
    const text = spec.slice(
      spec.indexOf('## Estimate'),
      spec.indexOf('## Draft the boxes')
    );

    expect(text).toContain('`CAP`');
    expect(text).toContain('`UNCOUNTED`');
    expect(text).toContain('npm run spec:size:local');

    for (const stale of [
      'String(CAP)',
      'lockfiles',
      'package-lock',
      "':!",
      '600',
    ]) {
      expect(text).not.toContain(stale);
    }

    expect(text).toContain(
      'Estimate: about N lines, measured on <Spec> (#n), tests <p>%, factor <f>'
    );
    expect(text).toContain('code lines × p ÷ (100 − p)');
    expect(text).toContain('× the factor');
    expect(text).toContain('rounded to 10');
    expect(text).toContain('below 1');
    expect(text).toContain('`no factor`');
    expect(text).toContain('no comparable Spec');
    expect(text).toContain('by hand');
  });
});

describe('/refine question the requirements', () => {
  const rule = 'SKILL.md#question-the-requirements';
  const stepFive = (file: string) => item(read(file), 5);

  it('says in how-we-work.md that the requirements are a draft', () => {
    const text = readFileSync(
      join(process.cwd(), 'docs/how-we-work.md'),
      'utf8'
    );

    expect(text).toContain('<a id="requirements-are-a-draft"></a>');
    expect(text).toContain('**The requirements are a draft.**');
  });

  it('has the rule in Rules for every mode, with its link', () => {
    const skill = read('SKILL.md');
    const rules = skill.slice(skill.indexOf('## Rules for every mode'));

    expect(rules).toContain('<a id="question-the-requirements"></a>');
    expect(rules).toContain('**Question the requirements**');
    expect(rules).toContain('how-we-work.md#requirements-are-a-draft');
    expect(rules).toContain('Do not invent requirements');
  });

  it('links the rule from step 5 of each slice file', () => {
    expect(stepFive('slice-milestone.md')).toContain(rule);
    expect(stepFive('slice-intent.md')).toContain(rule);
  });

  it('tells a Chore and a Bug to write each doubt in the doubt Intent', () => {
    for (const file of ['chore.md', 'bug.md']) {
      expect(read(file)).toContain('filing.md#file-a-doubt-intent');
    }
  });

  it('files one doubt Intent, and files nothing without a yes', () => {
    const filing = read('filing.md');
    const text = filing.slice(filing.indexOf('## File a doubt Intent'));

    expect(text).toContain('Intent: Check <IDs> in the requirements');
    expect(text).toContain('File the doubt Intent now?');
    expect(text).toContain('If the answer is not yes, file nothing.');
    expect(text).toContain('--type Intent');
    expect(read('SKILL.md')).toContain('filing.md#file-a-doubt-intent');
  });
});

describe('/refine copy of main', () => {
  const copy = read('main-copy.md');
  const start = copy.slice(copy.indexOf('## Start'), copy.indexOf('## Step 8'));
  const step8 = copy.slice(copy.indexOf('## Step 8'));

  it('pulls only a clean main, and extracts a scratch copy in each other case', () => {
    const text = item(start, 2);

    expect(text).toContain('git pull --ff-only origin main');
    expect(text).toContain('git archive origin/main');
    expect(text).toContain('An untracked file is a change.');
  });

  it('installs no package through the node_modules link', () => {
    expect(item(start, 3)).toContain(
      'Never run `npm ci` or `npm install` in a scratch copy'
    );
  });

  it('follows a changed loaded file only if main has it, and does not stop', () => {
    const text = item(start, 4);

    expect(text).toContain('git ls-files --others --exclude-standard');
    expect(text).toContain('If the copy has no such file, do not follow');
    expect(text).toContain('Not on main');
    expect(text).toContain('Do not stop.');
  });

  it('refreshes the copy in step 8 only if main moved', () => {
    const text = item(step8, 2);

    expect(text).toContain('differs from the start commit');
    expect(text).toContain('git log --oneline <start commit>..origin/main');
    expect(text).toContain('check-round question');
  });
});

describe('/refine evidence practices', () => {
  const evidencePath = join(process.cwd(), '.claude/skills/refine/evidence.md');

  it('holds three fact practices and five refine-round practices', () => {
    expect(existsSync(evidencePath)).toBe(true);

    const text = read('evidence.md');
    const split = text.indexOf('## Refine round');
    // The Facts items live in a file that refresh.md reads too (plans/chores/C1314-rule-topic-files.md).
    const facts = readFileSync(
      join(process.cwd(), '.github/agent/shared-evidence.md'),
      'utf8'
    );
    const round = text.slice(split);
    const keys = [
      [facts, 'from its code source'],
      [facts, 'Grep the whole repo'],
      [facts, 'every reader'],
      [round, 'dry run on a copy of `main`'],
      [round, 'plans of the issue'],
      [round, 'trace what the new text affects'],
      [round, 'answered decisions'],
      [round, '`.github/agent/refresh.md` › Plan run step 3'],
    ] as const;

    expect(text.slice(text.indexOf('## Facts'), split)).toContain(
      '[`shared-evidence.md`](../../../.github/agent/shared-evidence.md)'
    );
    expect(split).toBeGreaterThan(text.indexOf('## Facts'));
    keys.forEach(([section, key], index) => {
      expect(item(section, index + 1)).toContain(key);
    });
    expect(text).toContain('Not checked: needs Chromium');
    expect(item(round, 8)).not.toContain('](');
  });

  it('tells a filed Spec to rewrite an option line that the body contradicts', () => {
    expect(item(read('spec.md'), 5)).toContain(
      'If an answer changes the body, rewrite each earlier option line that now contradicts the body.'
    );
  });

  it('links Method to evidence.md and keeps dry runs out of builds', () => {
    const skill = read('SKILL.md');
    const method = skill.slice(
      skill.indexOf('## Method'),
      skill.indexOf('## Rules for every mode')
    );

    expect(method).toContain('(evidence.md)');
    expect(skill).toContain(
      'A dry run on a copy of `main` in the scratchpad is not a build.'
    );
  });

  it('adds the design-system check to a filed Spec', () => {
    const spec = read('spec.md');
    const step = item(spec, 4);

    expect(step).toContain('design/CANVAS.md#changing-the-design-system');
    expect(step).toContain(
      'Add the two done checks and the Constraint sentence to _Acceptance checks_.'
    );
  });

  it('links refresh step 2 to the shared Facts file', () => {
    const refresh = readFileSync(
      join(process.cwd(), '.github/agent/refresh.md'),
      'utf8'
    );
    const step = item(refresh, 2);

    expect(step).toContain(
      'Follow [`shared-evidence.md`](shared-evidence.md).'
    );
    expect(step).toContain('Not checked: needs a dry run');
  });
});

describe('/refine edit comment', () => {
  const filing = read('filing.md');
  const write = filing.slice(
    filing.indexOf('### Write'),
    filing.indexOf('## If `gh` fails')
  );
  const step = (n: number) => {
    const start = write.indexOf(`\n${n}. `);
    const end = write.indexOf(`\n${n + 1}. `);

    expect(start).toBeGreaterThan(-1);

    return write.slice(start, end === -1 ? undefined : end);
  };
  const handOver = (file: string) => {
    const text = read(file);

    return text.slice(text.indexOf('## Hand-over'));
  };

  it('posts one comment after the body edit', () => {
    const text = step(4);

    expect(text).toContain('gh issue comment <n> --body-file');
    expect(text).toContain('each decision that the round added or answered');
    expect(text).toContain('No other box changed.');
    expect(text).toContain('The body changed:');
  });

  it('shows the comment text under the question, and one yes covers it', () => {
    const text = step(2);

    expect(text).toContain('Edit #<n> now, and post the comment below?');
    expect(text).toContain('Show the comment text');
    expect(text).toContain('A yes covers the new links and the comment.');
  });

  it('keeps the failure rules in step 5', () => {
    const text = step(5);

    expect(text.toLowerCase()).toContain('post no comment');
    expect(text).toContain('the comment text');
    expect(text).toContain('If the comment fails');
  });

  it('moves the links and labels steps to 6 and 7', () => {
    expect(step(6)).toContain('Set the new links');
    expect(step(7)).toContain('Set `status: draft`?');
  });

  it('reads the state of each blocker', () => {
    expect(filing).toContain('blockedBy(first: 50) { nodes { number state } }');
  });

  it('asks the label question in spec mode only, with its four conditions', () => {
    const text = step(7);
    const label = text.slice(text.indexOf('in `spec` mode'));

    expect(label).not.toBe(text);
    for (const condition of [
      'The edit of step 3 worked.',
      'The issue has `status: draft`.',
      'no plan file',
      'no open plan PR',
      'no blocker with the state `OPEN`',
    ]) {
      expect(label).toContain(condition);
    }

    const options = [
      '`status: ready-for-po`',
      '`status: ready-for-dev`',
      'Keep `status: draft`',
    ].map(option => label.indexOf(option));

    expect(options[0]).toBeGreaterThan(-1);
    expect(options).toEqual([...options].sort((a, b) => a - b));
    expect(label).toContain("--remove-label 'status: draft'");
  });

  it('prints the comment text under a pasted body', () => {
    const text = filing.slice(
      filing.indexOf('## Editing a filed issue'),
      filing.indexOf('### Read')
    );

    expect(text).toContain('Write steps 1 to 4, 6 and 7');
    expect(text).toContain('comment text under the body');
  });

  it('hands a replaced Spec body to Write steps 2 to 5', () => {
    const text = handOver('slice-intent.md');

    expect(text).toContain('Write steps 2 to 5');
    expect(text.indexOf('Superseded:')).toBeGreaterThan(-1);
    expect(text.indexOf('Superseded:')).toBeLessThan(
      text.indexOf('Write steps 2 to 5')
    );
    expect(text).toContain('filing.md#editing-a-filed-issue');
  });

  it('prints the comment text under the four Bug sections', () => {
    const text = handOver('bug.md');

    expect(text).toContain('comment text');
    expect(text).toContain('This replaces the first rule of Write step 5.');
    expect(text).toContain('or the body edit fails');
    expect(text).toContain('a step or part of a step');
    expect(text).not.toContain('Write step 4');
  });
});
