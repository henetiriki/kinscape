import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The folder of the workflow files, from the repo root.
export const WORKFLOWS = join(process.cwd(), '.github/workflows');

export const readWorkflow = (file: string) =>
  readFileSync(join(WORKFLOWS, file), 'utf8');
