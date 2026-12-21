import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Writes `content` under `root`, as JSON unless it is a string. Returns the path. */
export const writeFixture = (root: string, name: string, content: unknown) => {
  const path = join(root, name);

  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(
    path,
    typeof content === 'string' ? content : JSON.stringify(content)
  );

  return path;
};
