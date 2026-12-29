import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';

import type { Env } from '#ks/scripts/types.ts';

import { writeSummary } from '#ks/scripts/step-summary.mts';

// Writes the summary page of one mutation.yml job from the JSON report of Stryker. The table has the
// score and the survivor count of the job's scope, so nobody opens the HTML report to see them.
// The score is the one that Stryker calculates: Killed and Timeout count as detected. A mutant that
// failed to compile or run, or that Stryker ignored, is not valid and counts for nothing.
// Usage: node scripts/mutation-summary.mts <mutation.json>, with MUTATION_SCOPE set. With no report,
// MUTATION_TIMEOUT_MINUTES (the limit of the Stryker step) goes into the line that says so.
// The Markdown goes to $GITHUB_STEP_SUMMARY, or to the terminal when the variable has no value.

const report = z.object({
  files: z.record(
    z.string(),
    z.object({ mutants: z.array(z.object({ status: z.string() })) })
  ),
});

type Counts = Record<string, number>;

const count = (text: string): Counts => {
  const counts: Counts = {};
  const { files } = report.parse(JSON.parse(text));

  for (const { mutants } of Object.values(files)) {
    for (const { status } of mutants) {
      counts[status] = (counts[status] ?? 0) + 1;
    }
  }

  return counts;
};

// A step that crashes or passes its limit leaves no report. GitHub gives no outcome that tells the
// two apart, so the line names the limit, which is true for both. A step that fails under the floor
// writes its report, so it has a table.
const noReport = (limit: string | undefined): string =>
  limit !== undefined && /^[1-9]\d*$/.test(limit)
    ? `Stryker did not finish. The step limit is ${limit} minutes. See the job log.`
    : 'Stryker wrote no report.';

export const render = (
  scope: string,
  text: string | undefined,
  limit?: string
): string => {
  const heading = `### Mutation: \`${scope}\``;

  if (text === undefined) {
    return `${heading}\n\n${noReport(limit)}`;
  }

  const counts = count(text);
  const detected = (counts.Killed ?? 0) + (counts.Timeout ?? 0);
  const survived = counts.Survived ?? 0;
  const noCoverage = counts.NoCoverage ?? 0;
  const valid = detected + survived + noCoverage;
  const score =
    valid === 0 ? 'n/a' : `${((detected / valid) * 100).toFixed(2)}%`;

  return [
    heading,
    '',
    '| Scope | Score | Valid mutants | Survived | NoCoverage |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| \`${scope}\` | ${score} | ${valid} | ${survived} | ${noCoverage} |`,
  ].join('\n');
};

export const run = (args: string[], env: Env): number => {
  const [path] = args;

  if (!path || !env.MUTATION_SCOPE) {
    console.error(
      'Usage: mutation-summary <mutation.json>, with MUTATION_SCOPE set'
    );

    return 1;
  }

  const markdown = render(
    env.MUTATION_SCOPE,
    existsSync(path) ? readFileSync(path, 'utf8') : undefined,
    env.MUTATION_TIMEOUT_MINUTES
  );

  writeSummary(env, markdown);

  return 0;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2), process.env);
}
