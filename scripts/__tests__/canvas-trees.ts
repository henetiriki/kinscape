import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach } from 'vitest';

/** A temp folder for each test, and a `write` that puts a file under one of its trees. */
export const treesFor = (prefix: string) => {
  let root = '';

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), prefix));
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  return {
    dir: (name: string): string => join(root, name),
    write: (dir: string, path: string, content: string): void => {
      mkdirSync(dirname(join(root, dir, path)), { recursive: true });
      writeFileSync(join(root, dir, path), content);
    },
  };
};
