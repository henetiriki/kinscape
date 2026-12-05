import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const section = (file: string, heading: string) =>
  read(file)
    .split(/^## /m)
    .find(part => part.split('\n')[0] === heading) ?? '';
const smells = () => section('.claude/rules/topics/code.md', 'Code smells');
const items = () => smells().split(/^- /m).slice(1);
// An example has the form: Example: `<file>` › `<name>`.
const EXAMPLE = /Example: `([^`]+)` › `([^`]+)`\./;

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

    expect(existsSync(join(root, file)), `${file} exists`).toBe(true);
    expect(read(file), `${file} has ${name}`).toContain(name);
  });
});

describe('the Pattern table rules of docs/architecture.md', () => {
  it.each([
    'name the test or lint rule that fails when it breaks',
    'List a new top-level folder or script in the _Where_ column',
    'to the `paths:` of that file too',
  ])('has the rule that says "%s"', text => {
    expect(section('docs/architecture.md', 'Patterns')).toContain(text);
  });
});
