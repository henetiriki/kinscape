import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { writeCopy } from '@ks/scripts/canvas-copy.mts';

let root: string;

const write = (dir: string, path: string, content: string): void => {
  mkdirSync(dirname(join(root, dir, path)), { recursive: true });
  writeFileSync(join(root, dir, path), content);
};

const copy = (): string => join(root, 'copy');
const build = (): string => join(root, 'build');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'canvas-write-'));
});

afterEach(() => {
  rmSync(root, { force: true, recursive: true });
});

describe('writeCopy', () => {
  it('copies a new file and a changed file, and deletes an extra file', () => {
    write('build', 'a/new.html', 'new');
    write('build', 'b.html', 'one');
    write('copy', 'b.html', 'two');
    write('copy', 'gone.html', 'x');

    expect(writeCopy(build(), copy()).toSorted()).toEqual([
      'differs b.html',
      'extra gone.html',
      'missing a/new.html',
    ]);
    expect(readFileSync(join(copy(), 'a/new.html'), 'utf8')).toBe('new');
    expect(readFileSync(join(copy(), 'b.html'), 'utf8')).toBe('one');
    expect(existsSync(join(copy(), 'gone.html'))).toBe(false);
  });

  it('changes nothing on a second run', () => {
    write('build', 'a.html', 'one');
    writeCopy(build(), copy());

    expect(writeCopy(build(), copy())).toEqual([]);
  });

  it('keeps assets and the two records of the copy', () => {
    write('build', 'a.html', 'one');
    write('copy', 'assets/G/a.svg', 'svg');
    write('copy', 'design-system.json', 'index');
    write('copy', 'checksums.json', 'sums');
    writeCopy(build(), copy());

    expect(readFileSync(join(copy(), 'assets/G/a.svg'), 'utf8')).toBe('svg');
    expect(readFileSync(join(copy(), 'design-system.json'), 'utf8')).toBe(
      'index'
    );
    expect(readFileSync(join(copy(), 'checksums.json'), 'utf8')).toBe('sums');
  });

  it('fails if the build output is absent', () => {
    expect(() => writeCopy(build(), copy())).toThrow(/design-system/);
  });
});
