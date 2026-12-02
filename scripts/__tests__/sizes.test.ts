import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { run } from '@ks/scripts/sizes.mts';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'sizes-'));
  writeFileSync(
    join(root, 'a.module.css'),
    '.a {\n  gap: 7px;\n  margin: 8px;\n}\n'
  );
  writeFileSync(join(root, 'b.ts'), 'export const gap = 7;\n');
});

afterEach(() => rmSync(root, { force: true, recursive: true }));

it('prints each local value with its file, line and reason', () => {
  writeFileSync(
    join(root, 'c.module.css'),
    '.a {\n  gap: 8px;\n  --thumb: 28px; /* local: shape */\n}\n'
  );

  const printed: string[] = [];

  expect(
    run(root, ['a.module.css', 'b.ts', 'c.module.css'], line =>
      printed.push(line)
    )
  ).toBe(0);

  expect(printed).toEqual(['c.module.css:3: --thumb (shape)']);
});

it('prints no local value of a .css file that the size check does not read', () => {
  writeFileSync(
    join(root, 'plain.css'),
    '.a {\n  --thumb: 28px; /* local: shape */\n}\n'
  );

  const printed: string[] = [];

  run(root, ['a.module.css', 'plain.css'], line => printed.push(line));

  expect(printed).toEqual([]);
});
