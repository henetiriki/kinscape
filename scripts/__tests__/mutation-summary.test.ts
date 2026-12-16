import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render, run } from '@ks/scripts/mutation-summary.mts';

const reportOf = (...statuses: string[][]): string =>
  JSON.stringify({
    files: Object.fromEntries(
      statuses.map((list, index) => [
        `lib/file-${index}.ts`,
        { mutants: list.map(status => ({ status })) },
      ])
    ),
  });

const HEADER = [
  '### Mutation: `lib/domain/**`',
  '',
  '| Scope | Score | Valid mutants | Survived | NoCoverage |',
  '| --- | ---: | ---: | ---: | ---: |',
];

describe('render', () => {
  it('scores Killed and Timeout as detected, over every valid mutant, and counts the survivors', () => {
    const text = reportOf(
      ['Killed', 'Killed', 'Timeout'],
      ['Survived', 'NoCoverage', 'Killed']
    );

    expect(render('lib/domain/**', text)).toBe(
      [...HEADER, '| `lib/domain/**` | 66.67% | 6 | 1 | 1 |'].join('\n')
    );
  });

  it('leaves out each mutant that is not valid', () => {
    const text = reportOf([
      'Killed',
      'CompileError',
      'RuntimeError',
      'Ignored',
    ]);

    expect(render('lib/domain/**', text)).toBe(
      [...HEADER, '| `lib/domain/**` | 100.00% | 1 | 0 | 0 |'].join('\n')
    );
  });

  it('gives the score to two decimals', () => {
    const text = reportOf([
      ...Array(970).fill('Killed'),
      ...Array(30).fill('Survived'),
    ]);

    expect(render('lib/domain/**', text)).toContain(
      '| 97.00% | 1000 | 30 | 0 |'
    );
  });

  it('gives n/a when no mutant is valid', () => {
    expect(render('lib/domain/**', reportOf(['Ignored']))).toBe(
      [...HEADER, '| `lib/domain/**` | n/a | 0 | 0 | 0 |'].join('\n')
    );
  });

  it('says that Stryker wrote no report', () => {
    expect(render('lib/domain/**', undefined)).toBe(
      '### Mutation: `lib/domain/**`\n\nStryker wrote no report.'
    );
  });

  it('gives the step limit when Stryker wrote no report and the limit is known', () => {
    expect(render('lib/domain/**', undefined, '225')).toBe(
      '### Mutation: `lib/domain/**`\n\nStryker did not finish. The step limit is 225 minutes. See the job log.'
    );
  });

  it.each(['', 'abc', '0', '-5', '22.5'])(
    'ignores the limit "%s" that is no whole number of minutes',
    limit => {
      expect(render('lib/domain/**', undefined, limit)).toBe(
        render('lib/domain/**', undefined)
      );
    }
  );

  it('shows the table, not the limit, when Stryker wrote a report', () => {
    const text = reportOf(['Killed']);

    expect(render('lib/domain/**', text, '225')).toBe(
      render('lib/domain/**', text)
    );
  });
});

describe('run', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'mutation-summary-'));
  });

  afterEach(() => {
    rmSync(dir, { force: true, recursive: true });
    vi.restoreAllMocks();
  });

  it('appends the table to $GITHUB_STEP_SUMMARY', () => {
    const report = join(dir, 'mutation.json');
    const summary = join(dir, 'summary.md');

    writeFileSync(report, reportOf(['Killed', 'Survived']));
    writeFileSync(summary, 'before\n');

    expect(
      run([report], {
        GITHUB_STEP_SUMMARY: summary,
        MUTATION_SCOPE: 'server/**',
      })
    ).toBe(0);
    expect(readFileSync(summary, 'utf8')).toBe(
      `before\n${render('server/**', reportOf(['Killed', 'Survived']))}\n`
    );
  });

  it('exits 0 and says that Stryker wrote no report when the file is missing', () => {
    const summary = join(dir, 'summary.md');

    expect(
      run([join(dir, 'missing.json')], {
        GITHUB_STEP_SUMMARY: summary,
        MUTATION_SCOPE: 'server/**',
      })
    ).toBe(0);
    expect(readFileSync(summary, 'utf8')).toBe(
      `${render('server/**', undefined)}\n`
    );
  });

  it('passes MUTATION_TIMEOUT_MINUTES to the line for a missing report', () => {
    const summary = join(dir, 'summary.md');

    expect(
      run([join(dir, 'missing.json')], {
        GITHUB_STEP_SUMMARY: summary,
        MUTATION_SCOPE: 'server/**',
        MUTATION_TIMEOUT_MINUTES: '225',
      })
    ).toBe(0);
    expect(readFileSync(summary, 'utf8')).toBe(
      '### Mutation: `server/**`\n\nStryker did not finish. The step limit is 225 minutes. See the job log.\n'
    );
  });

  it.each([
    ['no path', [], { MUTATION_SCOPE: 'server/**' }],
    ['no scope', ['mutation.json'], {}],
  ])('prints the usage and exits 1 with %s', (_, args, env) => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    expect(run(args, env)).toBe(1);
    expect(error).toHaveBeenCalledWith(
      'Usage: mutation-summary <mutation.json>, with MUTATION_SCOPE set'
    );
  });
});
