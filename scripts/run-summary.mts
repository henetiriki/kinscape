import { existsSync, readFileSync } from 'node:fs';

import type { Transcript } from '#ks/scripts/types.ts';

import { inlineCode, readSummary } from '#ks/scripts/agent-transcript.mts';
import { writeSummary } from '#ks/scripts/step-summary.mts';

// Writes a Claude run's summary page from the summary it uploads (agent-transcript.mts). GitHub lists
// no steps for a job in a called workflow, and a run's log ends where Claude starts, so this is what
// the run page shows.
// Usage: node scripts/run-summary.mts <claude-execution-output.json>
// The Markdown goes to $GITHUB_STEP_SUMMARY, or to the terminal when that is not set.

const MAX_TEXT = 2500;

export const formatDuration = (ms: number | undefined): string => {
  if (ms === undefined) {
    return 'n/a';
  }

  const seconds = Math.round(ms / 1000);

  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

// A fence longer than any run of backticks in the text, so Claude's words can't close it.
const fence = (text: string): string =>
  '`'.repeat(
    Math.max(3, ...[...text.matchAll(/`+/g)].map(([run]) => run.length + 1))
  );

// A table of each Bash call and its duration. A `|` in a command ends its cell. Only in a stopped
// run is a call with no duration one that did not finish.
const commandLines = (
  commands: Transcript['commands'],
  stopped: boolean
): string[] =>
  commands.length === 0
    ? []
    : [
        '',
        `<details><summary>Commands (${commands.length})</summary>`,
        '',
        '| # | Command | Duration |',
        '| ---: | --- | ---: |',
        ...commands.map(
          ({ command, durationMs }, at) =>
            `| ${at + 1} | ${inlineCode(command).replaceAll('|', '\\|')} | ${durationMs === undefined && stopped ? 'not finished' : formatDuration(durationMs)} |`
        ),
        '',
        '</details>',
      ];

export const render = (transcript: Transcript | undefined): string => {
  if (!transcript) {
    return [
      '### Claude run',
      '',
      'No summary was uploaded: Claude may not have started, the secret scan may have held it back (see the thread), or the run used a run-claude from before summaries.',
    ].join('\n');
  }

  const cost =
    transcript.costUsd === undefined
      ? 'n/a'
      : `$${transcript.costUsd.toFixed(2)}`;
  const tools = Object.entries(transcript.tools)
    .sort(([, a], [, b]) => b - a)
    .map(([name, count]) => `${name} ${count}`)
    .join(', ');
  const text =
    transcript.finalText.length > MAX_TEXT
      ? `${transcript.finalText.slice(0, MAX_TEXT)}…`
      : transcript.finalText;

  return [
    '### Claude run',
    '',
    '| Model | Turns | Cost | Duration | Outcome |',
    '| --- | ---: | ---: | ---: | --- |',
    `| ${transcript.model ?? 'n/a'} | ${transcript.turns ?? 'n/a'} | ${cost} | ${formatDuration(transcript.durationMs)} | ${transcript.outcome} |`,
    '',
    `**Permission denials:** ${transcript.denials.length === 0 ? 'none' : transcript.denials.length}`,
    ...transcript.denials.map(
      ({ detail, tool }) =>
        `- ${inlineCode(detail ? [tool, detail].join(': ') : tool)}`
    ),
    '',
    `**Tools used:** ${tools || 'none'}`,
    ...commandLines(transcript.commands, transcript.outcome === 'no result'),
    ...(text
      ? [
          '',
          "<details><summary>Claude's final message</summary>",
          '',
          fence(text),
          text,
          fence(text),
          '',
          '</details>',
        ]
      : []),
  ].join('\n');
};

export const run = (
  args: string[],
  env: Record<string, string | undefined>
) => {
  const [path] = args;

  if (!path) {
    console.error('Usage: run-summary <claude-execution-output.json>');

    return 1;
  }

  const markdown = render(
    existsSync(path) ? readSummary(readFileSync(path, 'utf8')) : undefined
  );

  writeSummary(env, markdown);

  return 0;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2), process.env);
}
