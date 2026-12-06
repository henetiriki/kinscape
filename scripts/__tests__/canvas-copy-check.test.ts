import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { report, run, staleFiles } from '@ks/scripts/canvas-copy-check.mts';

const STEPS =
  'Run steps 3 to 5 of Changing the design system (`design/CANVAS.md`) in a local session.';

let root: string;

const write = (dir: string, path: string, content: string): void => {
  mkdirSync(dirname(join(root, dir, path)), { recursive: true });
  writeFileSync(join(root, dir, path), content);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'canvas-copy-'));
});

afterEach(() => {
  rmSync(root, { force: true, recursive: true });
});

describe('staleFiles', () => {
  it('gives no stale file for the same trees', () => {
    const sums = { 'project/a.html': 'x' };

    expect(staleFiles(sums, { ...sums })).toEqual([]);
  });

  it('marks a changed hash as differs', () => {
    expect(
      staleFiles({ 'project/a.html': 'x' }, { 'project/a.html': 'y' })
    ).toEqual([{ kind: 'differs', path: 'a.html' }]);
  });

  it('marks a file only in the build as missing and only in the copy as extra', () => {
    expect(
      staleFiles({ 'project/b.html': 'x' }, { 'project/a.html': 'x' })
    ).toEqual([
      { kind: 'extra', path: 'a.html' },
      { kind: 'missing', path: 'b.html' },
    ]);
  });

  it('skips each path under assets', () => {
    expect(
      staleFiles(
        { 'project/assets/Icons/a.svg': 'x' },
        { 'project/assets/Icons/b.svg': 'y' }
      )
    ).toEqual([]);
  });
});

describe('report', () => {
  it('prints one error line per file, then the steps', () => {
    expect(report([{ kind: 'differs', path: 'a/preview.html' }])).toEqual([
      '::error file=design/canvas/project/ds/kinscape/a/preview.html::a/preview.html differs',
      STEPS,
    ]);
  });
});

describe('run', () => {
  it('returns 0 and prints nothing when the trees match', () => {
    write('build', 'a.html', 'one');
    write('copy', 'a.html', 'one');
    write('build', 'design-system.json', 'a');
    write('copy', 'checksums.json', 'b');
    write('build', 'assets/G/a.svg', 'a');

    const lines: string[] = [];

    expect(
      run(join(root, 'build'), join(root, 'copy'), l => lines.push(l))
    ).toBe(0);
    expect(lines).toEqual([]);
  });

  it('returns 1 and names each stale file with its canvas path', () => {
    write('build', 'a.html', 'one');
    write('copy', 'a.html', 'two');
    write('build', 'b.html', 'one');
    write('copy', 'c.html', 'one');

    const lines: string[] = [];

    expect(
      run(join(root, 'build'), join(root, 'copy'), l => lines.push(l))
    ).toBe(1);
    expect(lines).toEqual([
      '::error file=design/canvas/project/ds/kinscape/a.html::a.html differs',
      '::error file=design/canvas/project/ds/kinscape/b.html::b.html missing',
      '::error file=design/canvas/project/ds/kinscape/c.html::c.html extra',
      STEPS,
    ]);
  });
});
