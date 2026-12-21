import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// A new folder in the OS temp folder, for a test to use as the repo root.
export const makeRoot = (prefix: string) => mkdtempSync(join(tmpdir(), prefix));

export const removeRoot = (root: string) => {
  rmSync(root, { force: true, recursive: true });
};

// Writes a file under `root`, makes its folders, and returns its full path.
export const writeUnder = (root: string, name: string, content: string) => {
  const path = join(root, name);

  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);

  return path;
};

// Runs `git` in `root`.
export const gitIn = (root: string, ...args: string[]) => {
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  execFileSync('git', args, { cwd: root });
};
