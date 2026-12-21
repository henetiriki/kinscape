import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

/** The files that git tracks and that exist on disk. The empty name after the last `\0` does not exist. */
export const trackedFiles = (): string[] =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(existsSync);
