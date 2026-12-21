import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { run as runChecks } from '@ks/scripts/pr-checks.mts';
import { run } from '@ks/scripts/spec-size-local.mts';

type Row = [string, number, number];

// The file list of PR #1285, from `gh api`: filename, additions, deletions.
const PR_1285: Row[] = [
  ['app/globals.css', 1, 1],
  ['design/topics/tokens.md', 7, 5],
  ['docs/architecture.md', 4, 4],
  ['lib/design/__tests__/dtcg-fixtures.ts', 0, 6],
  ['lib/design/__tests__/literals.test.ts', 19, 141],
  ['lib/design/__tests__/local.test.ts', 16, 0],
  ['lib/design/__tests__/sizes.test.ts', 193, 27],
  ['lib/design/__tests__/spacing.test.ts', 16, 2],
  ['lib/design/__tests__/typed.test.ts', 35, 3],
  ['lib/design/css.mts', 6, 0],
  ['lib/design/groups.mts', 87, 8],
  ['lib/design/literals.mts', 13, 30],
  ['lib/design/local.mts', 7, 8],
  ['lib/design/reasons.mts', 4, 1],
  ['lib/design/sizes.mts', 100, 99],
  ['lib/design/spacing.mts', 3, 7],
  ['lib/design/style-dictionary.mts', 2, 8],
  ['lib/design/ts-literals.mts', 2, 2],
  ['lib/design/typed.mts', 31, 12],
  ['lib/design/types.ts', 8, 3],
  ['plans/SC.16.1-one-reader-each.md', 112, 0],
  ['scripts/__tests__/design-export.test.ts', 233, 1],
  ['scripts/design-export.mts', 153, 28],
];

const lines = (rows: Row[]): string =>
  rows
    .map(([filename, additions, deletions]) =>
      JSON.stringify({ additions, deletions, filename, status: 'modified' })
    )
    .join('\n');

const git = () => 'https://github.com/example/repo.git\n';
const token = { GH_TOKEN: 'secret' };

// The file list of PR #1442: 1,589 counted lines, 63% of them tests.
const PR_1442: Row[] = [
  ['app/@map/MapWithPins.tsx', 71, 29],
  ['app/@map/__tests__/MapWithPins.test.tsx', 111, 0],
  ['app/@map/__tests__/usePersonSearch.test.tsx', 247, 0],
  ['app/@map/usePersonSearch.tsx', 174, 0],
  ['design/canvas/VERSION', 1, 1],
  ['design/canvas/project/canvas.json', 2, 2],
  ['design/canvas/project/ds/kinscape/checksums.json', 2, 2],
  ['design/canvas/project/ds/kinscape/components/bundle.js', 1, 1],
  ['design/canvas/project/ds/kinscape/components/index.d.ts', 26, 0],
  ['design/canvas/project/ds/kinscape/design-system.json', 4, 4],
  ['e2e/fixture-search.spec.ts', 124, 0],
  ['features/map/components/MapShell.module.css', 5, 0],
  ['features/map/components/MapShell.tsx', 108, 4],
  ['features/map/components/MapView.tsx', 18, 7],
  ['features/map/components/__tests__/MapShell.test.tsx', 118, 1],
  ['features/map/components/__tests__/MapView.test.tsx', 88, 3],
  ['features/map/index.ts', 5, 2],
  ['features/map/types.ts', 29, 0],
  ['features/people/components/PersonField.tsx', 1, 4],
  ['features/people/components/__tests__/nameOf.test.ts', 21, 0],
  ['features/people/components/__tests__/searchRows.test.ts', 98, 0],
  ['features/people/components/nameOf.ts', 5, 0],
  ['features/people/components/searchRows.ts', 37, 0],
  ['features/people/index.ts', 2, 0],
  ['lib/domain/dates/fuzzy-date.mts', 2, 1],
  ['lib/domain/map/view.mts', 6, 0],
  ['lib/domain/pins/__tests__/first-pin.test.ts', 190, 0],
  ['lib/domain/pins/first-pin.mts', 69, 0],
  ['lib/domain/pins/types.ts', 7, 0],
  ['plans/M3.3.9-person-search.md', 153, 0],
  ['scripts/prepare-map-data.mts', 1, 1],
];

type Answers = { body?: null | string; issue?: string };

const NO_CLOSES = 'No closing line.';
const SPEC = { issueType: { name: 'Spec' } };

// A fake `exec` that answers only the three `gh` calls of the script for PR 1285 or 1442 and for
// issue 1415: the file list, the PR (`pulls/<n>`) and the closed issue. Any other call throws.
const exec = (
  rows: Row[],
  { body = 'Closes #1415', issue = JSON.stringify(SPEC) }: Answers = {}
) =>
  vi.fn((_command: string, args: string[]) => {
    // `args[0]` is the path of gh-fetch.mts.
    const call = args.slice(1).join(' ');

    for (const pr of ['1285', '1442']) {
      if (
        call ===
        `api --paginate repos/{owner}/{repo}/pulls/${pr}/files --jq .[] | @json`
      ) {
        return lines(rows);
      }

      if (call === `api repos/{owner}/{repo}/pulls/${pr}`) {
        return JSON.stringify({ body });
      }
    }

    if (call === 'issue view 1415 --json body,issueType') {
      return issue;
    }

    throw new Error(`unexpected gh call: ${call}`);
  });

const spec = (body: string): string => JSON.stringify({ body, ...SPEC });

describe('spec-size-local', () => {
  const log = vi.spyOn(console, 'log');
  const error = vi.spyOn(console, 'error');

  beforeEach(() => {
    log.mockImplementation(() => undefined);
    error.mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('prints the usage line for no argument and for a bad argument', () => {
    for (const args of [[], ['12a']]) {
      expect(run(args, token, { exec: exec([]), git })).toBe(1);
    }

    expect(error).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledWith(
      'Usage: npm run spec:size:local -- <PR number>, with GH_TOKEN set'
    );
  });

  it('prints the usage line before it checks the token', () => {
    expect(run(['x'], { GH_TOKEN: '' }, { exec: exec([]), git })).toBe(1);
    expect(error.mock.calls[0][0]).toContain('Usage');
  });

  it('names GH_TOKEN when the token is empty', () => {
    expect(run(['1285'], { GH_TOKEN: '' }, { exec: exec([]), git })).toBe(1);
    expect(error.mock.calls[0][0]).toContain('GH_TOKEN');
  });

  it('prints the counts of PR 1285 and no factor', () => {
    const body = { body: NO_CLOSES };

    expect(run(['1285'], token, { exec: exec(PR_1285, body), git })).toBe(0);
    expect(log).toHaveBeenCalledWith(
      '1,336 counted lines, 692 test lines, test share 52%, no factor'
    );
  });

  it('prints the factor of the closed Spec', () => {
    const answers = { issue: spec('Estimate: about 875 lines, measured.') };

    expect(run(['1442'], token, { exec: exec(PR_1442, answers), git })).toBe(0);
    expect(log).toHaveBeenCalledWith(
      '1,589 counted lines, 1,001 test lines, test share 63%, factor 1.82'
    );
  });

  it('prints a factor below 1 for an Estimate above the counted lines', () => {
    const rows: Row[] = [['lib/a.mts', 1000, 0]];
    const answers = { issue: spec('Estimate: about 2,000 lines') };

    run(['1285'], token, { exec: exec(rows, answers), git });

    expect(log).toHaveBeenCalledWith(
      '1,000 counted lines, 0 test lines, test share 0%, factor 0.50'
    );
  });

  it('removes the factor of the Estimate line before it divides', () => {
    const rows: Row[] = [['lib/a.mts', 1000, 0]];
    const answers = {
      issue: spec('Estimate: about 500 lines, measured on X (#1), factor 2.50'),
    };

    run(['1285'], token, { exec: exec(rows, answers), git });

    expect(log).toHaveBeenCalledWith(
      '1,000 counted lines, 0 test lines, test share 0%, factor 5.00'
    );
  });

  it('prints no factor for a Chore, a Spec with no Estimate and no Closes line', () => {
    const chore = {
      body: 'Estimate: about 5 lines',
      issueType: { name: 'Chore' },
    };
    const cases: Answers[] = [
      { issue: JSON.stringify(chore) },
      { issue: spec('No estimate here.') },
      { body: 'Closes #1 and Closes #2' },
      { body: null },
    ];

    for (const answers of cases) {
      run(['1285'], token, { exec: exec(PR_1285, answers), git });
    }

    expect(
      log.mock.calls.map(([text]) => String(text).split(', ').pop())
    ).toEqual(Array(4).fill('no factor'));
  });

  const notFound = (): never => {
    throw new Error('gh: Not Found (HTTP 404)');
  };

  // The exit code of a run for PR 1285 whose `exec` is `failing`.
  const exitWith = (failing: Parameters<typeof run>[2]['exec']) =>
    run(['1285'], token, { exec: failing, git });

  it('prints the message of a failed PR call', () => {
    const failing = vi.fn((_command: string, args: string[]) => {
      if (args.some(arg => arg.endsWith('/files'))) {
        return lines(PR_1285);
      }

      return notFound();
    });

    expect(exitWith(failing)).toBe(1);
    expect(error).toHaveBeenCalledWith('gh: Not Found (HTTP 404)');
  });

  it('prints the message of a failed read', () => {
    const failing = vi.fn(notFound);

    expect(exitWith(failing)).toBe(1);
    expect(error).toHaveBeenCalledWith('gh: Not Found (HTTP 404)');
  });

  it('counts as the Size check counts', () => {
    const rows: Row[] = [
      ['lib/a.mts', 600, 300],
      ['lib/b.mts', 0, 0],
      ['lib/__tests__/a.test.ts', 100, 0],
      ['lib/c.mts', 0, 0],
      ['plans/x.md', 50, 0],
      ['data/y.json', 70, 0],
    ];
    const rest = (args: string[]): string => {
      if (args[0] === 'pr') {
        return JSON.stringify({
          baseRefOid: 'a',
          body: 'Closes #1',
          headRefName: 'feature',
          headRefOid: 'b',
          labels: [],
        });
      }

      if (args[0] === 'issue') {
        return JSON.stringify({ issueType: { name: 'Chore' }, state: 'OPEN' });
      }

      return lines(rows);
    };

    runChecks(
      ['1285'],
      { GH_REPO: 'example/repo' },
      { append: vi.fn(), gh: rest }
    );

    const size = log.mock.calls
      .map(([text]) => String(text))
      .join('\n')
      .match(/- Size: (\d+) changed lines/);

    log.mockClear();
    run(['1285'], token, { exec: exec(rows), git });

    const counted = String(log.mock.calls[0][0]).match(/^([\d,]+) counted/);

    expect(size?.[1]).toBe('1000');
    expect(counted?.[1].replaceAll(',', '')).toBe(size?.[1]);
  });
});
