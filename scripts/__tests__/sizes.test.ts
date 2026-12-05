import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { run } from '@ks/scripts/sizes.mts';

let root: string;

const BOARD = 'design/canvas/project/A.dc.html';

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'sizes-'));
  mkdirSync(join(root, 'design/canvas/project'), { recursive: true });
  writeFileSync(
    join(root, 'design/kinscape.tokens.json'),
    JSON.stringify({
      size: {
        touch: {
          $description: 'A floor: the touch target.',
          $type: 'dimension',
          $value: { unit: 'px', value: 44 },
        },
      },
    })
  );
  writeFileSync(join(root, BOARD), '<i data-own="shape" style="gap: 4px"></i>');
  writeFileSync(
    join(root, 'a.module.css'),
    '.a {\n  gap: 7px;\n  margin: 8px;\n}\n'
  );
  writeFileSync(join(root, 'b.ts'), 'export const gap = 7;\n');
});

afterEach(() => rmSync(root, { force: true, recursive: true }));

it('prints each local value, typed token and board mark, in that order', () => {
  writeFileSync(
    join(root, 'c.module.css'),
    '.a {\n  gap: 8px;\n  --thumb: 28px; /* local: shape */\n}\n'
  );

  const printed: string[] = [];

  run(root, ['a.module.css', 'b.ts', 'c.module.css', BOARD], line =>
    printed.push(line)
  );

  expect(printed).toEqual([
    'c.module.css:3: --thumb 28px (shape)',
    'size.touch: 44px (A floor: the touch target.)',
    `${BOARD}:1: i gap: 4px (shape)`,
  ]);
});

it('prints no local value of a .css file that the size check does not read', () => {
  writeFileSync(
    join(root, 'plain.css'),
    '.a {\n  --thumb: 28px; /* local: shape */\n}\n'
  );

  const printed: string[] = [];

  run(root, ['a.module.css', 'plain.css'], line => printed.push(line));

  expect(printed).toEqual(['size.touch: 44px (A floor: the touch target.)']);
});
