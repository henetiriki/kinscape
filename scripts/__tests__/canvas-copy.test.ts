import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { treesFor } from '@ks/scripts/__tests__/canvas-trees';
import { writeCopy } from '@ks/scripts/canvas-copy.mts';

const { dir, write } = treesFor('canvas-write-');

describe('writeCopy', () => {
  it('copies a new file and a changed file, and deletes an extra file', () => {
    write('build', 'a/new.html', 'new');
    write('build', 'b.html', 'one');
    write('copy', 'b.html', 'two');
    write('copy', 'gone.html', 'x');

    expect(writeCopy(dir('build'), dir('copy')).toSorted()).toEqual([
      'differs b.html',
      'extra gone.html',
      'missing a/new.html',
    ]);
    expect(readFileSync(join(dir('copy'), 'a/new.html'), 'utf8')).toBe('new');
    expect(readFileSync(join(dir('copy'), 'b.html'), 'utf8')).toBe('one');
    expect(existsSync(join(dir('copy'), 'gone.html'))).toBe(false);
  });

  it('changes nothing on a second run', () => {
    write('build', 'a.html', 'one');
    writeCopy(dir('build'), dir('copy'));

    expect(writeCopy(dir('build'), dir('copy'))).toEqual([]);
  });

  it('keeps assets and the two records of the copy', () => {
    write('build', 'a.html', 'one');
    write('copy', 'assets/G/a.svg', 'svg');
    write('copy', 'design-system.json', 'index');
    write('copy', 'checksums.json', 'sums');
    writeCopy(dir('build'), dir('copy'));

    expect(readFileSync(join(dir('copy'), 'assets/G/a.svg'), 'utf8')).toBe(
      'svg'
    );
    expect(readFileSync(join(dir('copy'), 'design-system.json'), 'utf8')).toBe(
      'index'
    );
    expect(readFileSync(join(dir('copy'), 'checksums.json'), 'utf8')).toBe(
      'sums'
    );
  });

  it('fails if the build output is absent', () => {
    expect(() => writeCopy(dir('build'), dir('copy'))).toThrow(/design-system/);
  });
});
