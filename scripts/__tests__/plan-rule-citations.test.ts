import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';

// A file names a rule by its anchor in a topic file of .claude/rules/topics/, never by its number.
// A renumbered list leaves every number wrong, and no check fails.
// Each topic file lists its `##` headings, with the anchors under each in order.
const RULE_FILES: {
  path: string;
  sections: { anchors: string[]; heading: string }[];
}[] = [
  {
    path: '.claude/rules/topics/tests.md',
    sections: [
      { anchors: ['test-first', 'failing-tests'], heading: 'Write tests' },
      { anchors: [], heading: 'Test quality' },
      { anchors: [], heading: 'Checks per run' },
    ],
  },
  {
    path: '.claude/rules/topics/code.md',
    sections: [
      { anchors: [], heading: 'Code smells' },
      { anchors: [], heading: 'Scale' },
    ],
  },
  {
    path: '.claude/rules/topics/git.md',
    sections: [
      { anchors: [], heading: 'Branches' },
      { anchors: [], heading: 'Commit messages' },
      { anchors: [], heading: 'Hooks, push and merge' },
    ],
  },
  {
    path: '.claude/rules/topics/pull-requests.md',
    sections: [
      {
        anchors: ['small-departures', 'big-departures'],
        heading: 'Departures from the plan',
      },
      {
        anchors: ['ready-check', 'draft-state', 'status-labels'],
        heading: 'Before ready',
      },
      { anchors: ['title-and-body', 'final-comment'], heading: 'PR text' },
    ],
  },
  {
    path: '.claude/rules/topics/plans.md',
    sections: [
      { anchors: ['item-types', 'plan-before-code'], heading: 'Item types' },
      {
        anchors: [
          'related-issues',
          'pattern-files',
          'design-files',
          'files-table',
          'decisions',
          'lists',
        ],
        heading: 'Before you draft',
      },
      { anchors: ['plan-pr-flow'], heading: 'Plan PR' },
      { anchors: [], heading: 'Filing a Chore' },
    ],
  },
  {
    path: '.claude/rules/topics/scope.md',
    sections: [
      { anchors: ['ready-label', 'stale-facts'], heading: 'Before you build' },
      {
        anchors: ['build-ownership', 'hand-back', 'design-system'],
        heading: 'Who builds',
      },
      {
        anchors: ['missing-components', 'too-big', 'unlikely-cases'],
        heading: 'While you build',
      },
    ],
  },
  { path: '.claude/rules/topics/data.md', sections: [] },
  {
    path: '.claude/rules/topics/security.md',
    sections: [
      { anchors: [], heading: 'Workflows' },
      { anchors: [], heading: 'New infrastructure' },
    ],
  },
  {
    path: '.claude/rules/topics/writing.md',
    sections: [
      { anchors: [], heading: 'All text' },
      { anchors: [], heading: 'Readers' },
      { anchors: [], heading: 'Code comments' },
      { anchors: [], heading: 'STE' },
    ],
  },
];
// The files that a run or a session loads: an agent file, a Claude workflow, a skill or AGENTS.md.
const LOADED = [
  '.github/agent/*.md',
  '.github/workflows/claude-*.yml',
  '.claude/skills/**/*.md',
  'AGENTS.md',
];
// The other files that cite a rule.
const IN_SCOPE = [
  ...RULE_FILES.map(rule => rule.path),
  'docs/building.md',
  'docs/how-we-work.md',
  'docs/glossary.md',
  'design/CANVAS.md',
  'design/DESIGN.md',
  'plans/TEMPLATE.md',
  '.github/pull_request_template.md',
  'eslint.config.mjs',
  'scripts/agent-approve.mts',
  '.github/ISSUE_TEMPLATE/4-chore.yml',
  'scripts/hand-back.mts',
  'scripts/plan-new.mts',
  'scripts/__tests__/load-agent-files.test.ts',
  'scripts/__tests__/test-modifiers-config.test.ts',
];
const BY_NUMBER = /\brules?\s+\d+/gi;
const ANCHOR = /<a id="([^"]+)"><\/a>/g;
const IN_FILE_LINK = /\]\(#([\w-]+)\)/g;

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const numberCitations = (text: string) =>
  [...text.matchAll(BY_NUMBER)].map(m => m[0]);

const anchors = (text: string) => [...text.matchAll(ANCHOR)].map(m => m[1]);

// The GitHub slug of a `##` heading, which a link can name like an anchor.
const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .replace(/ /g, '-');

// The anchors under each `##` heading, in order. A heading with no anchor has an empty list.
const sections = (text: string) =>
  text
    .split(/^## /m)
    .slice(1)
    .map(block => ({
      anchors: anchors(block),
      heading: block.split('\n')[0],
    }));

// The anchor names that a text cites in one topic file, from these kinds of link:
// - a link to it from any folder (`../.claude/rules/topics/x.md#a`);
// - a link inside it;
// - a link from a file beside it (`x.md#a`);
// - a plain-text name (`.claude/rules/topics/x.md, a rule`).
const citedNames = (
  text: string,
  rulePath: string,
  where: { besideRules?: boolean; inRules?: boolean } = {}
) => {
  const name = escaped(rulePath.replace(/^\.claude\//, ''));
  const file = escaped(posix.basename(rulePath));

  return [
    ...[...text.matchAll(new RegExp(`${name}#([\\w-]+)`, 'g'))].map(m => m[1]),
    ...(where.inRules ? [...text.matchAll(IN_FILE_LINK)].map(m => m[1]) : []),
    ...(where.besideRules
      ? [
          ...text.matchAll(
            new RegExp(`\\]\\((?:\\./)?${file}#([\\w-]+)\\)`, 'g')
          ),
        ].map(m => m[1])
      : []),
    ...[...text.matchAll(new RegExp(`${name}, ([\\w-]+) rule`, 'g'))].map(
      m => m[1]
    ),
  ];
};

const missingAnchors = (
  text: string,
  known: string[],
  rulePath: string,
  where: { besideRules?: boolean; inRules?: boolean } = {}
) =>
  [...new Set(citedNames(text, rulePath, where))].filter(
    name => !known.includes(name)
  );

const loadedFiles = () =>
  execFileSync(
    // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
    'git',
    ['ls-files', '--', ...LOADED.map(glob => `:(glob)${glob}`)],
    { encoding: 'utf8' }
  )
    .split('\n')
    .filter(Boolean);

describe('rule citations (fixtures)', () => {
  const TESTS = '.claude/rules/topics/tests.md';
  const SCOPE = '.claude/rules/topics/scope.md';

  it('finds a citation by number', () => {
    expect(
      numberCitations(
        'Follow .claude/rules/topics/scope.md rule 10, then rules 2 and 4.'
      )
    ).toEqual(['rule 10', 'rules 2']);
  });

  it('accepts a citation by name', () => {
    expect(
      numberCitations(
        'Follow [the failing-tests rule](.claude/rules/topics/tests.md#failing-tests).'
      )
    ).toEqual([]);
  });

  it('finds a citation by number in a comment', () => {
    expect(numberCitations('// .claude/rules/topics/scope.md rule 4')).toEqual([
      'rule 4',
    ]);
  });

  it('maps each heading to its anchors', () => {
    expect(
      sections(
        'Intro <a id="x"></a>\n## One\n<a id="a"></a>**A.** x\n<a id="b"></a>**B.** y\n## Two\n<a id="c"></a>**C.** z'
      )
    ).toEqual([
      { anchors: ['a', 'b'], heading: 'One' },
      { anchors: ['c'], heading: 'Two' },
    ]);
  });

  it('slugs a heading as GitHub does', () => {
    expect(slug('Code smells (not style)')).toBe('code-smells-not-style');
    expect(slug('Checks per run')).toBe('checks-per-run');
  });

  it('finds a heading with no anchor', () => {
    expect(
      sections('## One\n<a id="a"></a>**A.** x\n## Two\n**B.** y')
    ).toEqual([
      { anchors: ['a'], heading: 'One' },
      { anchors: [], heading: 'Two' },
    ]);
  });

  it('names a link to a removed anchor, from any folder', () => {
    const known = anchors('1. <a id="failing-tests"></a>**Failing tests.**');

    expect(
      missingAnchors(
        '[a](../.claude/rules/topics/tests.md#failing-tests) [b](../../../.claude/rules/topics/tests.md#test-first)',
        known,
        TESTS
      )
    ).toEqual(['test-first']);
  });

  it('names a plain-text name that has no anchor', () => {
    expect(
      missingAnchors(
        '.claude/rules/topics/tests.md, failing-tests rule',
        [],
        TESTS
      )
    ).toEqual(['failing-tests']);
  });

  it('names an in-file link to a removed anchor', () => {
    expect(
      missingAnchors('see [the rule](#too-big)', [], SCOPE, {
        inRules: true,
      })
    ).toEqual(['too-big']);
    expect(missingAnchors('see [the rule](#too-big)', [], SCOPE)).toEqual([]);
  });

  it('names a sibling link to a removed anchor, only in a file beside it', () => {
    const text = 'see [the rule](tests.md#test-first)';

    expect(missingAnchors(text, [], TESTS, { besideRules: true })).toEqual([
      'test-first',
    ]);
    expect(missingAnchors(text, [], TESTS)).toEqual([]);
    expect(
      missingAnchors('see [the rule](./tests.md#test-first)', [], TESTS, {
        besideRules: true,
      })
    ).toEqual(['test-first']);
  });

  it('does not take a cite of another topic file', () => {
    expect(
      missingAnchors(
        'the [rule](../../.claude/rules/topics/scope.md#test-first)',
        [],
        TESTS
      )
    ).toEqual([]);
    expect(
      missingAnchors(
        'the [rule](../../.claude/rules/topics/scope.md#test-first)',
        ['hand-back'],
        SCOPE
      )
    ).toEqual(['test-first']);
  });
});

describe('rule citations (repo)', () => {
  const rules = RULE_FILES.map(rule => ({
    ...rule,
    text: readFileSync(rule.path, 'utf8'),
  }));
  const files = [...new Set([...IN_SCOPE, ...loadedFiles()])];

  // Claude Code loads each file of .claude/rules/topics/ whole, so each rule applies with no
  // citation, and this list is the folder.
  it('lists each topic file in .claude/rules/topics/', () => {
    expect(
      readdirSync('.claude/rules/topics')
        .map(name => `.claude/rules/topics/${name}`)
        .sort()
    ).toEqual(RULE_FILES.map(rule => rule.path).sort());
  });

  // A `paths:` block would load the file only for those paths, not in every session.
  it.each(RULE_FILES)('$path has no frontmatter', rule => {
    expect(readFileSync(rule.path, 'utf8')).toMatch(/^# /);
  });

  // data.md has no `##` heading, so the section pin above holds none of its anchors.
  it('keeps the anchors of .claude/rules/topics/data.md', () => {
    expect(
      anchors(readFileSync('.claude/rules/topics/data.md', 'utf8'))
    ).toEqual(['data-rules', 'untrusted-text', 'comment-filter']);
  });

  it.each(rules)('$path has each named anchor under its heading', rule => {
    expect(sections(rule.text)).toEqual(rule.sections);
  });

  // writing.md numbers the 16 STE rules of the standard, so it may cite one by number.
  it('no file cites a rule by number', () => {
    const cited = files
      .filter(path => path !== '.claude/rules/topics/writing.md')
      .flatMap(path =>
        numberCitations(readFileSync(path, 'utf8')).map(
          citation => `${path}: ${citation}`
        )
      );

    expect(cited).toEqual([]);
  });

  it.each(rules)('every cited rule name has an anchor in $path', rule => {
    const known = [
      ...anchors(rule.text),
      ...sections(rule.text).map(({ heading }) => slug(heading)),
    ];
    const missing = files.flatMap(path =>
      missingAnchors(readFileSync(path, 'utf8'), known, rule.path, {
        besideRules: path.startsWith('.claude/rules/topics/'),
        inRules: path === rule.path,
      }).map(name => `${path}: ${name}`)
    );

    expect(missing).toEqual([]);
  });
});
