import { appendFileSync } from 'node:fs';

/** Writes a line to the `$GITHUB_OUTPUT` file of a workflow step, or to stdout when it is not set. */
export const outputLine = (line: string): void => {
  const file = process.env.GITHUB_OUTPUT;

  if (file) {
    appendFileSync(file, `${line}\n`);
  } else {
    console.log(line);
  }
};
