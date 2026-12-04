import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';

import { importsOf } from '@ks/scripts/rule-imports.mts';

// A file names a rule by its anchor in a topic file of docs/rules/, never by its number: a
// renumbered list leaves every number wrong, and no check fails.
// Each topic file lists its `##` headings, with the anchors under each in order.
const RULE_FILES: {
  path: string;
  sections: { anchors: string[]; heading: string }[];
}[] = [
  {
    path: 'docs/rules/tests.md',
    sections: [
      { anchors: ['test-first', 'failing-tests'], heading: 'Write tests' },
      { anchors: [], heading: 'Test quality' },
      { anchors: [], heading: 'Checks per run' },
    ],
  },
  {
    path: 'docs/rules/code.md',
    sections: [
      { anchors: [], heading: 'Code smells' },
      { anchors: [], heading: 'Placement' },
      { anchors: [], heading: 'Pattern table' },
      { anchors: [], heading: 'Scale' },
    ],
  },
  {
    path: 'docs/rules/git.md',
    sections: [
      { anchors: [], heading: 'Branches' },
      { anchors: [], heading: 'Commit messages' },
      { anchors: [], heading: 'Hooks, push and merge' },
    ],
  },
  {
    path: 'docs/rules/pull-requests.md',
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
    path: 'docs/rules/plans.md',
    sections: [
      { anchors: ['item-types', 'plan-before-code'], heading: 'Item types' },
      {
        anchors: [
          'related-issues',
          'pattern-files',
          'design-files',
          'decisions',
        ],
        heading: 'Before you draft',
      },
      { anchors: ['plan-pr-flow'], heading: 'Plan PR' },
      { anchors: [], heading: 'Filing a Chore' },
    ],
  },
  {
    path: 'docs/rules/scope.md',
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
  { path: 'docs/rules/data.md', sections: [] },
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

// The anchor names that a text cites in one topic file: links to it from anywhere (`docs/rules/x.md#a`,
// `rules/x.md#a`), links inside it, links from a file beside it (`x.md#a`) and plain-text names
// (`docs/rules/x.md, a rule`).
const citedNames = (
  text: string,
  rulePath: string,
  where: { besideRules?: boolean; inRules?: boolean } = {}
) => {
  const name = escaped(rulePath.replace(/^docs\//, ''));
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
    'git',
    ['ls-files', '--', ...LOADED.map(glob => `:(glob)${glob}`)],
    { encoding: 'utf8' }
  )
    .split('\n')
    .filter(Boolean);

describe('rule citations (fixtures)', () => {
  const TESTS = 'docs/rules/tests.md';
  const SCOPE = 'docs/rules/scope.md';

  it('finds a citation by number', () => {
    expect(
      numberCitations('Follow docs/rules/scope.md rule 10, then rules 2 and 4.')
    ).toEqual(['rule 10', 'rules 2']);
  });

  it('accepts a citation by name', () => {
    expect(
      numberCitations(
        'Follow [the failing-tests rule](docs/rules/tests.md#failing-tests).'
      )
    ).toEqual([]);
  });

  it('finds a citation by number in a comment', () => {
    expect(numberCitations('// docs/rules/scope.md rule 4')).toEqual([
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
        '[a](../docs/rules/tests.md#failing-tests) [b](rules/tests.md#test-first)',
        known,
        TESTS
      )
    ).toEqual(['test-first']);
  });

  it('names a plain-text name that has no anchor', () => {
    expect(
      missingAnchors('docs/rules/tests.md, failing-tests rule', [], TESTS)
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
        'the [rule](../../docs/rules/scope.md#test-first)',
        [],
        TESTS
      )
    ).toEqual([]);
    expect(
      missingAnchors(
        'the [rule](../../docs/rules/scope.md#test-first)',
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

  // Every agent loads each topic file whole, so each rule applies with no citation.
  it('lists each topic file that CLAUDE.md imports', () => {
    expect(RULE_FILES.map(rule => rule.path)).toEqual(
      importsOf(readFileSync('CLAUDE.md', 'utf8')).filter(path =>
        path.startsWith('docs/rules/')
      )
    );
  });

  // A topic file that CLAUDE.md does not import loads in no run.
  it('finds no file in docs/rules/ that CLAUDE.md does not import', () => {
    expect(
      readdirSync('docs/rules')
        .map(name => `docs/rules/${name}`)
        .sort()
    ).toEqual(RULE_FILES.map(rule => rule.path).sort());
  });

  // data.md has no `##` heading, so the section pin above holds none of its anchors.
  it('keeps the anchors of docs/rules/data.md', () => {
    expect(anchors(readFileSync('docs/rules/data.md', 'utf8'))).toEqual([
      'data-rules',
      'untrusted-text',
      'comment-filter',
    ]);
  });

  it.each(rules)('$path has each named anchor under its heading', rule => {
    expect(sections(rule.text)).toEqual(rule.sections);
  });

  it('no file cites a rule by number', () => {
    const cited = files.flatMap(path =>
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
        besideRules: path.startsWith('docs/rules/'),
        inRules: path === rule.path,
      }).map(name => `${path}: ${name}`)
    );

    expect(missing).toEqual([]);
  });
});
