import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

/** Each tracked file that exists on disk. */
export const trackedFiles = (): string[] =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(path => path !== '' && existsSync(path));

/** Each tracked `.ts`, `.tsx` and `.mts` file outside `design/canvas/`. */
export const tracked = (): string[] =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep git in a different folder
  execFileSync('git', ['ls-files', '*.ts', '*.tsx', '*.mts'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(path => path !== '' && !path.startsWith('design/canvas/'));

/** The text of each file, by path. */
export const readAll = (paths: string[]): Record<string, string> =>
  Object.fromEntries(paths.map(path => [path, readFileSync(path, 'utf8')]));

/** Each `path:line` where `matches` is true for the line. */
export const linesWhere = (
  files: Record<string, string>,
  matches: (line: string) => boolean
): string[] =>
  Object.entries(files).flatMap(([path, text]) =>
    text
      .split('\n')
      .flatMap((line, index) => (matches(line) ? [`${path}:${index + 1}`] : []))
  );
