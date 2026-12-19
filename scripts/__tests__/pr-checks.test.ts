import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrChecksDeps } from '@ks/scripts/types.ts';

import { CAP, raised, run } from '@ks/scripts/pr-checks.mts';

const ENV = { GH_REPO: 'owner/repo' };
const BASE = 'b'.repeat(40);
const HEAD = 'a'.repeat(40);
const MERGE = 'c'.repeat(40);
const APPROVED = 'd'.repeat(40);
const LATER = 'e'.repeat(40);
const PLAN_PATH = 'plans/chores/C1-x.md';
const APPROVAL = 'plan(C1): approved by @tech-lead';

type Commit = { message: string; sha: string };

type File = {
  additions?: number;
  deletions?: number;
  filename: string;
  previous_filename?: string;
  status?: string;
};

// `plans` is the plan at the head. `approvedPlans` is the plan at the approval commit: it
// defaults to `plans`, and a null copy is a plan that does not exist at that commit.
type World = {
  approvedPlans?: Record<string, null | string>;
  basePackage?: string;
  baseSuppressions?: null | string;
  body?: string;
  branch?: string;
  commits?: Commit[];
  failing?: string[];
  files?: File[];
  headPackage?: string;
  headSuppressions?: null | string;
  issue?: { issueType: { name: string } | null; state: string };
  labels?: string[];
  plans?: Record<string, string>;
  tipPackage?: string;
};

const plan = (rows: string, deviations = ''): string => `# Plan

## Files that change

| File | What |
| ---- | ---- |
${rows}

## Deviations
${deviations}
`;

const pkg = (dependencies: Record<string, string>) =>
  JSON.stringify({ dependencies, devDependencies: { vitest: '1' } });

// A null copy is a file that does not exist at that commit. gh writes the 404 to stderr.
const copy = (text: null | string | undefined): string | undefined => {
  if (text === null) {
    throw Object.assign(new Error('Command failed: gh api'), {
      stderr: 'gh: Not Found (HTTP 404)',
    });
  }

  return text;
};

// The plan at a ref: the approval commits read `approvedPlans`, and the head reads `plans`.
const planAnswer = (world: World, plan: string, ref: string): string => {
  const approved = ref === APPROVED || ref === LATER;
  const text = approved ? copy(world.approvedPlans?.[plan]) : undefined;

  return text ?? world.plans?.[plan] ?? '';
};

// The fake `gh` answer to a `contents/` call: a package.json, a suppressions file or a plan.
const contentsAnswer = (
  world: World,
  call: string,
  fail: (name: string) => void
): string => {
  const path = /contents\/([^?]+)\?ref=(\w+)/.exec(call);
  const [, name, ref] = path ?? [];

  if (name === 'package.json') {
    fail(ref === MERGE ? 'base' : 'head');

    // The base tip differs from the merge base: `main` moved after the branch point.
    if (ref === MERGE) return world.basePackage ?? pkg({});

    return ref === BASE
      ? (world.tipPackage ?? pkg({}))
      : (world.headPackage ?? pkg({}));
  }

  if (name === 'eslint-suppressions.json') {
    fail(ref === MERGE ? 'baseSup' : 'headSup');

    return (
      copy(ref === MERGE ? world.baseSuppressions : world.headSuppressions) ??
      '{}'
    );
  }

  fail('plan');

  return planAnswer(world, decodeURIComponent(name), ref);
};

// A fake `gh` that answers from `world`; a name in `failing` throws.
const setup = (world: World = {}) => {
  const append = vi.fn();
  const gh = vi.fn((args: string[]): string => {
    const [first, second] = args;
    const call = args.join(' ');
    const fail = (name: string) => {
      if (world.failing?.includes(name)) {
        throw new Error(`${name} down`);
      }
    };

    if (first === 'pr') {
      fail('view');

      return JSON.stringify({
        baseRefOid: BASE,
        body: world.body ?? 'Closes #7',
        headRefName: world.branch ?? 'chore/x',
        headRefOid: HEAD,
        labels: (world.labels ?? []).map(name => ({ name })),
      });
    }

    if (first === 'issue') {
      fail('issue');

      return JSON.stringify(
        world.issue ?? { issueType: { name: 'Chore' }, state: 'OPEN' }
      );
    }

    // The PR commits, as `ghList` reads them: one JSON line for each commit. A real commit
    // message keeps its trailers after the subject.
    if (second === '--paginate' && call.includes('/commits')) {
      fail('commits');

      return (world.commits ?? [{ message: APPROVAL, sha: APPROVED }])
        .map(({ message, sha }) =>
          JSON.stringify({
            commit: { message: `${message}\n\nCo-Authored-By: x` },
            sha,
          })
        )
        .join('\n');
    }

    if (second === '--paginate') {
      fail('files');

      return (world.files ?? [{ filename: 'lib/a.ts' }])
        .map(file =>
          JSON.stringify({
            additions: 1,
            deletions: 1,
            status: 'added',
            ...file,
          })
        )
        .join('\n');
    }

    if (call.includes('/compare/')) {
      fail('merge');

      return `${MERGE}\n`;
    }

    return contentsAnswer(world, call, fail);
  });
  const deps: PrChecksDeps = { append, gh };

  return { append, deps, gh };
};

const check = (world: World = {}, env: Record<string, string> = {}) => {
  const { append, deps, gh } = setup(world);
  const code = run(['9'], { ...ENV, ...env }, deps);
  const lines = vi
    .mocked(console.log)
    .mock.calls.map(([text]) => String(text))
    .join('\n');

  return { append, code, gh, lines };
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('usage', () => {
  it('fails without a PR number or repo', () => {
    const { deps } = setup();

    expect(run([], ENV, deps)).toBe(1);
    expect(run(['9'], {}, deps)).toBe(1);
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it('fails every check when the PR cannot be read', () => {
    const { code, lines } = check({ failing: ['view'] });

    expect(code).toBe(1);
    expect(lines).toBe('- PR checks: reading the PR failed: view down');
  });

  it('fails only the checks that need the files when they cannot be read', () => {
    const { code, lines } = check({ failing: ['files'] });

    expect(code).toBe(1);
    expect(lines).toContain('Closes: pass.');

    for (const name of [
      'Edited tests',
      'New dependencies',
      'Size',
      'Suppressions',
    ]) {
      expect(lines).toContain(
        `- ${name}: reading the files failed: files down`
      );
    }
  });
});

describe('Closes', () => {
  it('passes with one open Spec, Bug or Chore', () => {
    const { code, lines } = check();

    expect(code).toBe(0);
    expect(lines).toContain('Closes: pass.');
  });

  it('ignores the text after an unterminated comment', () => {
    expect(check({ body: 'Closes #7\n<!-- Closes #8' }).code).toBe(0);
  });

  it('counts a repeated number once, and ignores case and comments', () => {
    const body = '<!-- Closes #1 -->\ncloses #7\nCloses #7';

    expect(check({ body }).code).toBe(0);
  });

  it('strips a comment that a removed comment leaves behind', () => {
    const body = '<!<!-- x -->-- Closes #1 -->\nCloses #7';

    expect(check({ body }).code).toBe(0);
  });

  it('fails with no Closes line', () => {
    const { code, lines } = check({ body: 'Fixes #7' });

    expect(code).toBe(1);
    expect(lines).toContain('holds 0 `Closes #n` lines');
  });

  it('fails with two different numbers', () => {
    expect(check({ body: 'Closes #7\nCloses #8' }).lines).toContain(
      'holds 2 `Closes #n` lines'
    );
  });

  it('fails for a closed issue', () => {
    const issue = { issueType: { name: 'Spec' }, state: 'CLOSED' };

    expect(check({ issue }).lines).toContain('issue #7 is not open.');
  });

  it('fails for an Intent and for an untyped issue', () => {
    const intent = { issueType: { name: 'Intent' }, state: 'OPEN' };
    const untyped = { issueType: null, state: 'OPEN' };

    expect(check({ issue: intent }).lines).toContain(
      'issue #7 has the Type "Intent", not Spec, Bug or Chore.'
    );
    expect(check({ issue: untyped }).lines).toContain(
      'issue #7 has the Type "", not Spec, Bug or Chore.'
    );
  });

  it('fails with the reason when the issue call fails', () => {
    expect(check({ failing: ['issue'] }).lines).toContain(
      '- Closes: reading issue #7 failed: issue down'
    );
  });
});

describe('Edited tests', () => {
  const edited = (status: string, extra: Partial<File> = {}): File => ({
    filename: 'lib/__tests__/a.test.ts',
    status,
    ...extra,
  });
  const listing = (path: string) => ({
    [PLAN_PATH]: plan(`| \`${path}\` | Changed | x |`),
  });
  const files = (file: File): File[] => [file, { filename: PLAN_PATH }];

  it('passes an added test and an edit to a listed test', () => {
    expect(check({ files: [edited('added')] }).lines).toContain(
      'Edited tests: pass.'
    );
    expect(
      check({
        files: files(edited('modified')),
        plans: listing('lib/__tests__/a.test.ts'),
      }).code
    ).toBe(0);
  });

  it('fails each edit status without a row', () => {
    for (const status of ['modified', 'removed', 'renamed', 'changed']) {
      expect(check({ files: files(edited(status)) }).lines).toContain(
        "- Edited tests: `lib/__tests__/a.test.ts` is edited, but the approved plan's Files that change table does not list it. The tech lead can accept it with the `tests: accepted` label."
      );
    }
  });

  it('fails a test that only the head table lists, not the approved plan', () => {
    const { code, lines } = check({
      approvedPlans: { [PLAN_PATH]: plan('') },
      files: files(edited('modified')),
      plans: listing('lib/__tests__/a.test.ts'),
    });

    expect(code).toBe(1);
    expect(lines).toContain('`lib/__tests__/a.test.ts` is edited');
  });

  it('fails a test that only a struck row lists', () => {
    const struck = {
      [PLAN_PATH]: plan('| ~~`lib/__tests__/a.test.ts`~~ | Changed | x |'),
    };

    expect(
      check({ files: files(edited('modified')), plans: struck }).code
    ).toBe(1);
  });

  it('passes with the label tests: accepted, and reads no plan', () => {
    const { code, gh } = check({
      files: files(edited('modified')),
      labels: ['tests: accepted'],
    });

    expect(code).toBe(0);
    expect(gh).not.toHaveBeenCalledWith(
      expect.arrayContaining([expect.stringContaining('/commits')])
    );
  });

  it('does not count a helper or a fixture as a test', () => {
    const helper = (filename: string) => [{ filename, status: 'modified' }];

    for (const filename of [
      'lib/domain/pins/__tests__/map-pin.ts',
      'lib/design/__tests__/react-18-cases.tsx',
      'e2e/gallery.config.ts',
      'e2e/helpers/seed.ts',
    ]) {
      expect(check({ files: helper(filename) }).lines).toContain(
        'Edited tests: pass.'
      );
    }
  });

  it('counts each test and spec file, whatever its extension', () => {
    for (const filename of [
      'a.test.tsx',
      'e2e/a.spec.ts',
      'lib/b.test.mts',
      'lib/c.spec.cjs',
    ]) {
      expect(check({ files: [{ filename, status: 'modified' }] }).code).toBe(1);
    }
  });

  it('counts a snapshot and a contract suite, which hold expected values', () => {
    for (const filename of [
      'features/map/__tests__/__snapshots__/style.test.ts.snap',
      'server/trees/__tests__/contract.ts',
      'server/auth/__tests__/session-contract.ts',
      'server/auth/__tests__/throttle-contract.ts',
    ]) {
      expect(check({ files: [{ filename, status: 'modified' }] }).code).toBe(1);
    }
  });

  it('does not count a file that only names a snapshot or a contract', () => {
    for (const filename of [
      'lib/snapshots/a.snap',
      'lib/contract.ts',
      'server/__tests__/contract-helper.mts',
    ]) {
      expect(
        check({ files: [{ filename, status: 'modified' }] }).lines
      ).toContain('Edited tests: pass.');
    }
  });

  it('fails with no approval commit', () => {
    const subjects = [
      'plan(C1): draft',
      'feat(C1): approved by @tech-lead',
      'plan(C1): approved by',
    ];
    const commits = subjects.map((message, index) => ({
      message,
      sha: String(index).repeat(40),
    }));

    for (const list of [[], commits]) {
      expect(
        check({
          commits: list,
          files: files(edited('modified')),
          plans: listing('lib/__tests__/a.test.ts'),
        }).code
      ).toBe(1);
    }
  });

  it('reads the plan at the last approval commit', () => {
    const { code, gh } = check({
      commits: [
        { message: APPROVAL, sha: APPROVED },
        { message: 'build(C1): lib/a.ts', sha: 'f'.repeat(40) },
        { message: APPROVAL, sha: LATER },
      ],
      files: files(edited('modified')),
      plans: listing('lib/__tests__/a.test.ts'),
    });
    const refs = gh.mock.calls.map(([args]) => args.join(' '));

    expect(code).toBe(0);
    expect(refs.some(call => call.includes(`ref=${LATER}`))).toBe(true);
    expect(refs.some(call => call.includes(`ref=${APPROVED}`))).toBe(false);
  });

  it('treats a plan that the approval commit lacks as empty, and still reads the others', () => {
    const second = 'plans/chores/C2-y.md';
    const both = [
      edited('modified'),
      { filename: PLAN_PATH },
      { filename: second },
    ];
    const { code, lines } = check({
      approvedPlans: { [PLAN_PATH]: null },
      files: both,
      plans: { [second]: listing('lib/__tests__/a.test.ts')[PLAN_PATH] },
    });

    // A 404 that threw would fail the check with "reading the plans failed", and so would the code.
    expect(lines).not.toContain('failed');
    expect(code).toBe(0);
  });

  it('fails a test when the only plan is missing at the approval commit', () => {
    const { code, lines } = check({
      approvedPlans: { [PLAN_PATH]: null },
      files: files(edited('modified')),
      plans: listing('lib/__tests__/a.test.ts'),
    });

    expect(code).toBe(1);
    expect(lines).toContain('`lib/__tests__/a.test.ts` is edited');
  });

  it('fails with the reason when the commits cannot be read', () => {
    expect(
      check({ failing: ['commits'], files: files(edited('modified')) }).lines
    ).toContain('- Edited tests: reading the plans failed: commits down');
  });

  it('fails an e2e edit and with no plan in the diff', () => {
    const e2e = { filename: 'e2e/a.spec.ts', status: 'modified' };

    expect(check({ files: [e2e] }).code).toBe(1);
  });

  it('accepts a row for the old or the new path of a rename', () => {
    const renamed = edited('renamed', {
      previous_filename: 'lib/__tests__/old.test.ts',
    });

    for (const path of [
      'lib/__tests__/old.test.ts',
      'lib/__tests__/a.test.ts',
    ]) {
      expect(check({ files: files(renamed), plans: listing(path) }).code).toBe(
        0
      );
    }
  });

  it('reads a rename out of a test path', () => {
    const renamed = {
      filename: 'lib/b.ts',
      previous_filename: 'lib/__tests__/old.test.ts',
      status: 'renamed',
    };

    expect(check({ files: files(renamed) }).code).toBe(1);
  });

  it('reads each changed plan, but not a removed one', () => {
    const second = 'plans/chores/C2-y.md';
    const both = [
      edited('modified'),
      { filename: PLAN_PATH },
      { filename: second },
    ];

    expect(
      check({
        files: both,
        plans: { [second]: listing('lib/__tests__/a.test.ts')[PLAN_PATH] },
      }).code
    ).toBe(0);
    expect(
      check({
        files: [edited('modified'), { filename: PLAN_PATH, status: 'removed' }],
        plans: listing('lib/__tests__/a.test.ts'),
      }).code
    ).toBe(1);
  });

  it('fails with the reason when a plan cannot be read', () => {
    expect(
      check({ failing: ['plan'], files: files(edited('modified')) }).lines
    ).toContain('- Edited tests: reading the plans failed: plan down');
  });
});

describe('New dependencies', () => {
  const changed: File[] = [
    { filename: 'package.json', status: 'modified' },
    { filename: PLAN_PATH },
  ];
  const added = { basePackage: pkg({}), headPackage: pkg({ zod: '1' }) };

  it('passes when package.json is not in the diff', () => {
    expect(check().lines).toContain('New dependencies: pass.');
  });

  it('passes a version change and a removed package', () => {
    expect(
      check({
        basePackage: pkg({ old: '1', zod: '1' }),
        files: changed,
        headPackage: pkg({ zod: '2' }),
      }).code
    ).toBe(0);
  });

  it('passes a package named in a package.json row', () => {
    const plans = {
      [PLAN_PATH]: plan('| `package.json` | Changed | Add zod |'),
    };

    expect(check({ ...added, files: changed, plans }).code).toBe(0);
  });

  it('passes a package named in a Big: line', () => {
    for (const bullet of ['', '- ', '* ']) {
      const plans = {
        [PLAN_PATH]: plan('', `${bullet}Big: add zod, for the parser.`),
      };

      expect(check({ ...added, files: changed, plans }).code).toBe(0);
    }
  });

  it('passes a package that ends a sentence', () => {
    const plans = {
      [PLAN_PATH]: plan('| `package.json` | Changed | Add zod. |'),
    };
    const big = { [PLAN_PATH]: plan('', 'Big: add zod.') };

    expect(check({ ...added, files: changed, plans }).code).toBe(0);
    expect(check({ ...added, files: changed, plans: big }).code).toBe(0);
  });

  it('compares with package.json at the merge base, not the base tip', () => {
    const { code, gh } = check({
      basePackage: pkg({ zod: '1' }),
      files: changed,
      headPackage: pkg({ zod: '1' }),
      tipPackage: pkg({}),
    });

    expect(code).toBe(0);
    expect(gh).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.stringContaining(`compare/${BASE}...${HEAD}`),
      ])
    );
  });

  it('fails a package that the plan does not name', () => {
    const plans = {
      [PLAN_PATH]: plan(
        '| `lib/a.ts` | Changed | zod |\n| `package.json` | Changed | Add zodiac |',
        'Add zod later.\nBig: add zod-x.\n\n## Risks\n\nBig: add zod.'
      ),
    };

    expect(check({ ...added, files: changed, plans }).lines).toContain(
      '- New dependencies: `zod` is a new dependency, but the plan names it in no `package.json` row and no Big: line.'
    );
  });

  it('fails with no plan, and for each dependency section', () => {
    const headPackage = JSON.stringify({
      devDependencies: { a: '1' },
      optionalDependencies: { b: '1' },
      peerDependencies: { c: '1' },
    });
    const { lines } = check({
      basePackage: '{}',
      files: [changed[0]],
      headPackage,
    });

    for (const name of ['a', 'b', 'c']) {
      expect(lines).toContain(`\`${name}\` is a new dependency`);
    }
  });

  it('finds a plan with no Deviations section', () => {
    const plans = { [PLAN_PATH]: '# Plan\n' };

    expect(check({ ...added, files: changed, plans }).code).toBe(1);
  });

  it('fails with the reason when a call fails', () => {
    for (const failing of ['base', 'head']) {
      expect(check({ failing: [failing], files: changed }).lines).toContain(
        `- New dependencies: reading package.json failed: ${failing} down`
      );
    }
    expect(
      check({ ...added, failing: ['plan'], files: changed }).lines
    ).toContain('- New dependencies: reading the plans failed: plan down');
    expect(check({ failing: ['merge'], files: changed }).lines).toContain(
      '- New dependencies: finding the merge base failed: merge down'
    );
  });
});

describe('Size', () => {
  const lines = (count: number, filename = 'lib/a.ts'): File[] => [
    { additions: count - 1, deletions: 1, filename },
  ];

  it('has the cap of 660', () => {
    expect(CAP).toBe(660);
  });

  it('passes 660 lines and fails 661', () => {
    expect(check({ files: lines(660) }).code).toBe(0);
    expect(check({ files: lines(661) }).lines).toContain(
      '- Size: 661 changed lines, over the cap of 660. A collaborator can accept the size with the `size: accepted` label.'
    );
  });

  it('passes 661 lines with the label', () => {
    expect(check({ files: lines(661), labels: ['size: accepted'] }).code).toBe(
      0
    );
  });

  it('does not count generated, data and plan paths', () => {
    const paths = [
      'package-lock.json',
      'data/a.json',
      'plans/chores/x.md',
      'design/canvas/a.html',
      'design/source/a.html',
      'design/home.jpg',
      'design/cards/a.html',
      'eslint-suppressions.json',
    ];

    expect(
      check({
        files: [...paths.flatMap(path => lines(700, path)), ...lines(1)],
      }).code
    ).toBe(0);
    expect(check({ files: lines(700, 'design/other/a.jpg') }).code).toBe(1);
  });
});

describe('Suppressions', () => {
  const changed: File[] = [
    { filename: 'eslint-suppressions.json', status: 'modified' },
  ];
  const book = (entries: Record<string, Record<string, number>>): string =>
    JSON.stringify(
      Object.fromEntries(
        Object.entries(entries).map(([file, rules]) => [
          file,
          Object.fromEntries(
            Object.entries(rules).map(([rule, count]) => [rule, { count }])
          ),
        ])
      )
    );
  const rule = 'sonarjs/no-nested-conditional';
  const fix =
    'Fix the new error, or give it an `eslint-disable` comment with its reason.';

  it('passes when the diff does not change the file', () => {
    expect(check().lines).toContain('Suppressions: pass.');
  });

  it('passes an equal count, a lower count and a removed entry', () => {
    const base = book({ 'a.ts': { [rule]: 2 }, 'b.ts': { [rule]: 1 } });

    for (const head of [
      book({ 'a.ts': { [rule]: 2 }, 'b.ts': { [rule]: 1 } }),
      book({ 'a.ts': { [rule]: 1 } }),
    ]) {
      const { code, lines } = check({
        baseSuppressions: base,
        files: changed,
        headSuppressions: head,
      });

      expect(code).toBe(0);
      expect(lines).toContain('Suppressions: pass.');
    }
  });

  it('passes a deleted file', () => {
    expect(
      check({
        baseSuppressions: book({ 'a.ts': { [rule]: 2 } }),
        files: changed,
        headSuppressions: null,
      }).code
    ).toBe(0);
  });

  it('fails a new file', () => {
    expect(
      check({
        baseSuppressions: '{}',
        files: changed,
        headSuppressions: book({ 'a.ts': { [rule]: 1 } }),
      }).lines
    ).toContain(
      `- Suppressions: \`a.ts\` has ${rule} 1 times, up from 0. ${fix}`
    );
  });

  it('fails a new file when the base has no suppressions file', () => {
    expect(
      check({
        baseSuppressions: null,
        files: changed,
        headSuppressions: book({ 'a.ts': { [rule]: 3 } }),
      }).code
    ).toBe(1);
  });

  it('fails a new rule and a higher count', () => {
    const base = book({ 'a.ts': { [rule]: 1 } });
    const other = 'sonarjs/cognitive-complexity';

    expect(
      check({
        baseSuppressions: base,
        files: changed,
        headSuppressions: book({ 'a.ts': { [other]: 1, [rule]: 1 } }),
      }).lines
    ).toContain(
      `- Suppressions: \`a.ts\` has ${other} 1 times, up from 0. ${fix}`
    );
    expect(
      check({
        baseSuppressions: base,
        files: changed,
        headSuppressions: book({ 'a.ts': { [rule]: 2 } }),
      }).lines
    ).toContain(
      `- Suppressions: \`a.ts\` has ${rule} 2 times, up from 1. ${fix}`
    );
  });

  it('compares a rename as a new file', () => {
    const files = [
      {
        filename: 'eslint-suppressions.json',
        previous_filename: 'old.json',
        status: 'renamed',
      },
    ];

    expect(
      check({
        baseSuppressions: '{}',
        files,
        headSuppressions: book({ 'a.ts': { [rule]: 1 } }),
      }).code
    ).toBe(1);
  });

  it('fails when a copy does not parse', () => {
    for (const bad of ['not json', '{"a.ts":{"r":{"count":"x"}}}']) {
      expect(check({ baseSuppressions: bad, files: changed }).lines).toContain(
        '- Suppressions: reading eslint-suppressions.json failed:'
      );
      expect(check({ files: changed, headSuppressions: bad }).lines).toContain(
        '- Suppressions: reading eslint-suppressions.json failed:'
      );
    }
  });

  it('fails with the reason when a call fails', () => {
    for (const failing of ['baseSup', 'headSup']) {
      expect(check({ failing: [failing], files: changed }).lines).toContain(
        `- Suppressions: reading eslint-suppressions.json failed: ${failing} down`
      );
    }
    expect(check({ failing: ['merge'], files: changed }).lines).toContain(
      '- Suppressions: finding the merge base failed: merge down'
    );
  });

  it('compares each file and rule of the head with the base', () => {
    const base = { 'a.ts': { [rule]: { count: 2 } } };

    expect(raised(base, base)).toEqual([]);
    expect(raised(base, {})).toEqual([]);
    expect(
      raised(base, {
        'a.ts': { [rule]: { count: 3 } },
        'b.ts': { [rule]: { count: 1 } },
      })
    ).toEqual([
      `Suppressions: \`a.ts\` has ${rule} 3 times, up from 2. ${fix}`,
      `Suppressions: \`b.ts\` has ${rule} 1 times, up from 0. ${fix}`,
    ]);
  });
});

describe('skips', () => {
  const bad: File[] = [
    { additions: 900, filename: 'lib/__tests__/a.test.ts', status: 'modified' },
  ];

  it('skips all five checks on three head branches', () => {
    for (const branch of [
      'bot/update-action-pins',
      'revert-12-x',
      'dependabot/npm_and_yarn/x',
    ]) {
      const { code, lines } = check({ body: '', branch, files: bad });

      expect(code).toBe(0);
      expect(lines).toContain(
        `Closes: skipped, because the head branch is \`${branch}\`.`
      );
      expect(lines).toContain('Size: skipped');
    }
  });

  it('skips a head branch without reading the files', () => {
    const { code } = check({ branch: 'revert-1-x', failing: ['files'] });

    expect(code).toBe(0);
  });

  it('does not skip other branches', () => {
    expect(check({ branch: 'revert', files: bad }).code).toBe(1);
  });

  it('skips checks 2 to 5 for a diff of only plans', () => {
    const files: File[] = [
      { additions: 900, filename: PLAN_PATH },
      { filename: 'plans/b.md', previous_filename: 'plans/a.md' },
    ];
    const { code, lines } = check({ files });

    expect(code).toBe(0);
    expect(lines).toContain('Closes: pass.');
    expect(lines).toContain(
      'Size: skipped, because each changed path is under `plans/`.'
    );
  });

  it('does not skip a rename out of plans/', () => {
    const files = [{ filename: 'lib/a.md', previous_filename: 'plans/a.md' }];

    expect(check({ files }).lines).toContain('Size: pass.');
  });
});

describe('summary', () => {
  it('appends the lines to $GITHUB_STEP_SUMMARY', () => {
    const { append } = check({}, { GITHUB_STEP_SUMMARY: 'summary.md' });

    expect(append).toHaveBeenCalledWith(
      'summary.md',
      expect.stringContaining('Size: pass.')
    );
  });

  it('only logs when $GITHUB_STEP_SUMMARY is not set', () => {
    expect(check().append).not.toHaveBeenCalled();
  });
});
