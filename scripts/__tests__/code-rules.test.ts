import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { section } from '@ks/scripts/__tests__/markdown';

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const smells = () =>
  section(read('.claude/rules/topics/code.md'), 'Code smells');
const items = () => smells().split(/^- /m).slice(1);
// An example has the form: Example: `<file>` › `<name>`.
const EXAMPLE = /Example: `([^`]+)` › `([^`]+)`\./;
// The declaration of a name: a CSS class, or a type, const, function, interface or class. A
// substring match passes after a rename of `ring`, because `ringInner` holds `ring`.
const declaration = (name: string) =>
  new RegExp(
    String.raw`(?:\.|\b(?:type|const|function|interface|class)\s+)${name}\b`
  );

describe('the code smell rules of code.md', () => {
  it('has four rules, each with a reason and an example', () => {
    expect(items()).toHaveLength(4);
    for (const item of items()) {
      expect(item, item).toContain('Why: ');
      expect(item, item).toMatch(EXAMPLE);
    }
  });

  // An example that a rename leaves stale fails here, so the PR that renames it updates the rule.
  it.each([0, 1, 2, 3])('names a file and a name on disk in rule %i', index => {
    const match = EXAMPLE.exec(items()[index] ?? '');
    const [, file = '', name = ''] = match ?? [];

    expect(name, 'the example names an identifier').toMatch(/^\w+$/);
    expect(existsSync(join(root, file)), `${file} exists`).toBe(true);
    expect(read(file), `${file} declares ${name}`).toMatch(declaration(name));
  });

  it('fails a name that only another name holds', () => {
    expect('.ringInner:is(:focus-visible)').not.toMatch(declaration('ring'));
    expect('export type BoundarySource = z.output').not.toMatch(
      declaration('Source')
    );
    expect('.ring:is(:focus-visible)').toMatch(declaration('ring'));
  });
});

describe('the Pattern table rules of docs/architecture.md', () => {
  it.each([
    'name the test or lint rule that fails when it breaks',
    'List a new top-level folder or script in the _Where_ column',
    'to the `paths:` of that file too',
  ])('has the rule that says "%s"', text => {
    expect(section(read('docs/architecture.md'), 'Patterns')).toContain(text);
  });
});
