import { describe, expect, it } from 'vitest';

import { importsOf, missingImports } from '@ks/scripts/rule-imports.mts';

const CLAUDE_MD = [
  '@AGENTS.md',
  '@docs/security.md',
  '@.claude/rules/topics/tests.md',
  '',
  '## Notes',
  '',
  '- Not an @import.',
].join('\n');

describe('importsOf', () => {
  it('lists each @ line of CLAUDE.md, in order', () => {
    expect(importsOf(CLAUDE_MD)).toEqual([
      'AGENTS.md',
      'docs/security.md',
      '.claude/rules/topics/tests.md',
    ]);
  });

  it('lists none when the file has no @ line', () => {
    expect(importsOf('# No imports')).toEqual([]);
  });
});

describe('missingImports', () => {
  const imports = importsOf(CLAUDE_MD);

  it('finds nothing when the list names every import', () => {
    expect(
      missingImports(
        imports,
        'AGENTS.md docs/security.md .claude/rules/topics/tests.md docs/patterns/map.md'
      )
    ).toEqual([]);
  });

  it('names each import that a broken list lacks', () => {
    expect(missingImports(imports, 'AGENTS.md docs/security.md')).toEqual([
      '.claude/rules/topics/tests.md',
    ]);
  });

  it('skips the imports that a caller gets another way', () => {
    expect(
      missingImports(
        imports,
        'docs/security.md .claude/rules/topics/tests.md',
        ['AGENTS.md']
      )
    ).toEqual([]);
  });

  it('reads a list with line breaks and repeated spaces', () => {
    expect(
      missingImports(
        imports,
        '  AGENTS.md\n docs/security.md   .claude/rules/topics/tests.md\n'
      )
    ).toEqual([]);
  });
});
