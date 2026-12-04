import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { copies, sentences } from '@ks/scripts/rule-copies.mts';

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const mdIn = (folder: string): string[] =>
  readdirSync(join(root, folder)).flatMap(name => {
    const path = `${folder}/${name}`;

    if (statSync(join(root, path)).isDirectory()) return mdIn(path);

    return name.endsWith('.md') ? [path] : [];
  });

// The topic files that every agent loads whole: each file of .claude/rules/topics/, and the
// CLAUDE.md imports other than AGENTS.md.
const TOPICS = [
  ...mdIn('.claude/rules/topics'),
  ...read('CLAUDE.md')
    .match(/^@(\S+)$/gm)!
    .map(line => line.slice(1))
    .filter(file => file !== 'AGENTS.md'),
];
// The files that must link a topic rule, not hold a copy of it (#1314).
const OTHERS = [
  'AGENTS.md',
  ...mdIn('.github/agent'),
  ...mdIn('.claude/skills').filter(file => !file.endsWith('/NOTICE.md')),
  'docs/how-we-work.md',
  'docs/building.md',
  'design/CANVAS.md',
  '.github/pull_request_template.md',
];
const textsOf = (files: string[]) =>
  Object.fromEntries(files.map(file => [file, read(file)]));

describe('sentences', () => {
  it('keeps the words of a sentence and drops link targets, anchors and marks', () => {
    expect(
      sentences(
        '<a id="x"></a>**Failing tests.** Fix the code, not the [test](../a.md#b) that `fails` today.'
      )
    ).toEqual(['fix the code, not the test that fails today']);
  });

  it('splits list items, table cells and sentences', () => {
    expect(
      sentences(
        [
          '- Run one command in each Bash call of the whole run. Use no pipe in any command of the run.',
          '| Build | Run the full test suite once before you push the branch |',
        ].join('\n')
      )
    ).toEqual([
      'run one command in each bash call of the whole run',
      'use no pipe in any command of the run',
      'run the full test suite once before you push the branch',
    ]);
  });

  it('drops emphasis and the final stop, so a copy with other marks still matches', () => {
    expect(
      sentences(
        'If the _Files that change_ table names a path, build the other rows.'
      )
    ).toEqual(
      sentences(
        'If the Files that change table names a path, build the other rows'
      )
    );
  });

  it('keeps a snake_case name', () => {
    expect(
      sentences('Set the main_files list of each caller to the topic files.')
    ).toEqual(['set the main_files list of each caller to the topic files']);
  });

  it('drops a sentence with fewer than eight words', () => {
    expect(sentences('Push. Then stop the run now.')).toEqual([]);
  });
});

describe('copies', () => {
  const topics = {
    '.claude/rules/topics/tests.md':
      '**Failing tests.** Fix the code, not the test, when a test fails in the build.',
  };

  it('names each file that holds a sentence of a topic file', () => {
    expect(
      copies(topics, {
        'a.md':
          'Step 3. Fix the code, not the [test](x.md), when a test fails in the build.',
        'b.md': 'Fix the code first.',
      })
    ).toEqual([
      {
        file: 'a.md',
        sentence: 'fix the code, not the test, when a test fails in the build',
        topic: '.claude/rules/topics/tests.md',
      },
    ]);
  });

  it('finds nothing when the files only link the rule', () => {
    expect(
      copies(topics, {
        'a.md':
          'Follow the [failing-tests rule](.claude/rules/topics/tests.md#failing-tests).',
      })
    ).toEqual([]);
  });

  it('finds no topic sentence in a role file, a shared file, a skill or a people doc', () => {
    expect(copies(textsOf(TOPICS), textsOf(OTHERS))).toEqual([]);
  });
});
