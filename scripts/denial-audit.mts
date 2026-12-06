import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Denial, Gh, Settings, Transcript } from '#ks/scripts/types.ts';

import {
  inlineCode,
  leadingCd,
  readSummary,
} from '#ks/scripts/agent-transcript.mts';

// Reads the summaries the past week's plan, build, @claude, review, fix and refresh runs uploaded and keeps one issue up
// to date with the permission denials that repeat, so the allowlist and the rules follow what the
// agents really try. Opens no issue when no denial repeats. Run weekly by claude-denial-audit.yml,
// which shows the result on the run page ($GITHUB_STEP_SUMMARY) as well as in the log.
// The run page gets the full table before the issue call. The issue gets a capped table and a link
// to the run page (see BODY_LIMIT).
// Usage: node scripts/denial-audit.mts, with GH_REPO set.

type Deps = {
  gh: Gh;
  now: Date;
  // The summaries a run uploaded, one per Claude session: none, one, or several (a refresh run has one per Spec).
  readArtifact: (runId: number) => string[];
  // A settings file in .github/agent/: its rules, and the command of its Bash hook.
  settings: (file: string) => Settings;
  // Appends Markdown to the run page.
  summary: (markdown: string) => void;
};

type Group = {
  costUsd: number;
  count: number;
  example: string;
  pattern: string;
  runs: number[];
  // What the settings of each workflow that hit it say about it, and what to do.
  settings: string;
  suggestion: string;
  // The workflows that hit it: plan, build, code-review, refresh.
  workflows: string[];
};

type Report = {
  costUsd: number;
  denials: number;
  // The estimated cost of the turns that made a denied call, and the cost of the runs that had one.
  deniedCostUsd: number;
  deniedRunsCostUsd: number;
  groups: Group[];
  runs: number;
  // The Bash calls the hook cut a leading `cd` from, per workflow with any.
  stripped: Record<string, number>;
  turns: number;
  // Denials that couldn't be linked to a turn, so have no cost.
  unlinked: number;
};

export const ISSUE_TITLE = 'Agent permission denials';

const WORKFLOWS = [
  'claude-plan.yml',
  'claude-build.yml',
  'claude-respond.yml',
  'claude-code-review.yml',
  'claude-fix-review.yml',
  'claude-resolve-conflict.yml',
  'claude-unblock.yml',
];
const DAYS = 7;
// A denial repeats when it hit this many runs, or this many times in all.
const REPEAT_RUNS = 2;
const REPEAT_COUNT = 3;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const RUN_ID = /^\d+$/;
// GitHub refuses an issue body over 65,536 characters. The guard counts UTF-16 units, never fewer
// than GitHub counts.
const BODY_LIMIT = 60_000;
const CAPPED_RUNS = 5;
const CAPPED_EXAMPLE = 200;

// Programs whose second word says what they do (`gh run`, `npm run`), so it belongs in the pattern.
const WITH_SUBCOMMAND = new Set(['docker', 'gh', 'git', 'npm', 'npx', 'pnpm']);

// What was denied, coarsely: a Bash command by its program (and subcommand), anything else by its tool.
export const patternOf = ({ detail, tool }: Denial): string => {
  // `DESIGN_SCREENS=x npm run …` is `npm run`: the variable's value must not split a group.
  const [program, next] = detail
    .replace(/^(?:[A-Za-z_]\w*=\S* )+/, '')
    .split(' ');

  if (tool !== 'Bash' || !program) {
    return tool;
  }

  return WITH_SUBCOMMAND.has(program) && next && !next.startsWith('-')
    ? `Bash: ${program} ${next}`
    : `Bash: ${program}`;
};

// The code review and the unblock refresh have settings of their own; every other workflow runs
// with settings.json.
const SETTINGS_FILES: Record<string, string> = {
  'claude-code-review.yml': 'review-settings.json',
  'claude-unblock.yml': 'refresh-settings.json',
};

const settingsFileOf = (workflow: string): string =>
  SETTINGS_FILES[workflow] ?? 'settings.json';

// The name shown in the Workflow column: the file's name, but the unblock workflow's Claude is the
// refresh agent (the unblock job runs none).
const NAMES: Record<string, string> = { 'claude-unblock.yml': 'refresh' };

const shortName = (workflow: string): string =>
  NAMES[workflow] ?? workflow.replace(/^claude-|\.yml$/g, '');

// Whether a permission rule covers a call, as Claude Code reads one: `Tool` is every use of the
// tool, `Bash(prefix:*)` a command that is the prefix or starts with it and a space, and any other
// `Bash(...)` the whole command, with `*` for any text. Path rules (`Read(...)`) are not matched.
const covers = (rule: string, tool: string, command: string): boolean => {
  const [, name, spec] = rule.match(/^(\w+)(?:\((.*)\))?$/s) ?? [];

  if (name !== tool) {
    return false;
  }

  if (spec === undefined) {
    return true;
  }

  if (tool !== 'Bash') {
    return false;
  }

  if (spec.endsWith(':*')) {
    const prefix = spec.slice(0, -2);

    return command === prefix || command.startsWith(`${prefix} `);
  }

  return new RegExp(
    `^${spec.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`,
    's'
  ).test(command);
};

// Whether the settings' Bash hook denies the command. The hook runs as in CI, with the workspace as
// `cwd`. It cuts a `cd` into the workspace, so it does not deny that `cd`.
const hookDenies = (hook: string, command: string): boolean => {
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
  const { stdout } = spawnSync('bash', ['-c', hook], {
    encoding: 'utf8',
    input: JSON.stringify({ cwd: process.cwd(), tool_input: { command } }),
  });

  try {
    return JSON.parse(stdout).hookSpecificOutput.permissionDecision === 'deny';
  } catch {
    // No output, or a hook that fails, leaves the call to the rules.
    return false;
  }
};

// A Bash call as the rules see it: the hook cuts a leading `cd` into the workspace.
const withoutCd = (command: string): string =>
  command.replace(leadingCd(process.cwd()), '');

// The part of a denied Bash call to name the group by: the first part, after a leading `cd` into the
// workspace, that the hook denies. Parts end at `;`, `&&` or `||`; the split ignores quotes and
// newlines (`detailOf` turns each newline into a space). With no such part, the call without that `cd`.
const deniedPartOf = ({ hook }: Settings, command: string): string => {
  const rest = withoutCd(command);

  return (
    (hook &&
      rest
        .split(/;|&&|\|\|/)
        .map(part => part.trim())
        .filter(Boolean)
        .find(part => hookDenies(hook, part))) ||
    rest
  );
};

// What a settings file says about a denied call: the hook, a deny rule, an allow rule, or nothing.
const statusOf = ({ allow, deny, hook }: Settings, denial: Denial): string => {
  const { tool } = denial;
  const detail = tool === 'Bash' ? withoutCd(denial.detail) : denial.detail;

  if (tool === 'Bash' && hook && hookDenies(hook, detail)) {
    return 'denied by the hook';
  }

  const denied = deny.find(rule => covers(rule, tool, detail));

  if (denied) {
    return `denied by ${inlineCode(denied)}`;
  }

  const allowed = allow.find(rule => covers(rule, tool, detail));

  return allowed ? `allowed by ${inlineCode(allowed)}` : 'no rule';
};

// What to do about a group, from its status in one settings file (issue #480).
const suggestionOf = (status: string): string => {
  if (status.startsWith('denied')) {
    return 'The agent is ignoring it, hook or prose.';
  }

  return status.startsWith('allowed')
    ? 'A chained part was denied.'
    : 'Allow it or hook it.';
};

// Reads the settings files in a folder (.github/agent) when the audit asks for one.
export const settingsReader =
  (dir: string) =>
  (file: string): Settings => {
    const { hooks, permissions } = JSON.parse(
      readFileSync(join(dir, file), 'utf8')
    ) as {
      hooks?: {
        PreToolUse?: { hooks: { command: string }[]; matcher: string }[];
      };
      permissions?: { allow?: string[]; deny?: string[] };
    };

    return {
      allow: permissions?.allow ?? [],
      deny: permissions?.deny ?? [],
      hook: hooks?.PreToolUse?.find(({ matcher }) => matcher === 'Bash')
        ?.hooks[0].command,
    };
  };

const OUTPUT_FILE = 'claude-execution-output.json';

// Reads the file of every artifact named claude-execution-output or starting with it. Where gh puts
// each one (in the folder itself or in a folder named for the artifact) is not relied on: every
// folder is searched.
export const artifactReader =
  (gh: Gh) =>
  (runId: number): string[] => {
    const dir = mkdtempSync(join(tmpdir(), 'denial-audit-'));

    try {
      gh([
        'run',
        'download',
        String(runId),
        '-p',
        'claude-execution-output',
        '-p',
        'claude-execution-output-*',
        '-D',
        dir,
      ]);

      return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name === OUTPUT_FILE)
        .map(entry => join(entry.parentPath, entry.name))
        .sort()
        .map(path => readFileSync(path, 'utf8'));
    } catch {
      // A run with no artifact (it stopped before Claude started, or it expired) has nothing to read.
      return [];
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  };

// The runs that have an unexpired summary, from one listing. Most runs have none (every issue
// close starts an unblock run), and a download per run would fail to say so.
// If the listing fails, nothing is known: every run is downloaded, as it was without a listing.
export const runsWithArtifacts = (
  gh: Gh,
  repo: string
): Set<number> | undefined => {
  try {
    return new Set(
      gh([
        'api',
        '--paginate',
        `repos/${repo}/actions/artifacts?per_page=100`,
        '--jq',
        '.artifacts[] | select(.expired | not) | select(.name == "claude-execution-output" or (.name | startswith("claude-execution-output-"))) | .workflow_run.id',
      ])
        .split('\n')
        .filter(Boolean)
        .map(Number)
    );
  } catch {
    console.error('The artifact listing failed: reading every run.');

    return undefined;
  }
};

// Most runs of these workflows are skipped (every comment, label and review starts one), so the
// date is asked of GitHub, not left to a count of the newest runs that skipped ones would fill.
const recentRunIds = (gh: Gh, workflow: string, since: Date): number[] =>
  JSON.parse(
    gh([
      'run',
      'list',
      '--workflow',
      workflow,
      '--created',
      `>=${since.toISOString().slice(0, 10)}`,
      '--limit',
      '500',
      '--json',
      'databaseId,createdAt,conclusion',
    ])
  )
    .filter(
      (run: { conclusion: string; createdAt: string }) =>
        run.conclusion !== '' &&
        run.conclusion !== 'skipped' &&
        new Date(run.createdAt) >= since
    )
    .map((run: { databaseId: number }) => run.databaseId);

type Collected = {
  groups: Map<string, Tally>;
  sessionsOf: Map<string, Set<number>>;
  stripped: Record<string, number>;
};

type Tally = {
  firstBy: Map<string, Denial>;
  // The denials in each run, to sort the group's runs by.
  perRun: Map<number, number>;
} & Omit<Group, 'runs'>;

type Transcripts = { id: number; transcript: Transcript; workflow: string }[];

// Each group keeps the first denial it saw under each settings file, to judge against that file,
// and the sessions (one per transcript) it hit: a refresh run with several has the same run id
// in each, so the run is linked once but each session counts toward a repeat (plan C482, D2).
const collect = (
  transcripts: Transcripts,
  settingsOf: (file: string) => Settings
): Collected => {
  const groups = new Map<string, Tally>();
  const sessionsOf = new Map<string, Set<number>>();
  const stripped: Record<string, number> = {};

  for (const [session, { id, transcript, workflow }] of transcripts.entries()) {
    const file = settingsFileOf(workflow);
    const name = shortName(workflow);

    if (transcript.stripped > 0) {
      stripped[name] = (stripped[name] ?? 0) + transcript.stripped;
    }

    for (const denial of transcript.denials) {
      const pattern = patternOf(
        denial.tool === 'Bash'
          ? { ...denial, detail: deniedPartOf(settingsOf(file), denial.detail) }
          : denial
      );
      const group = groups.get(pattern) ?? {
        costUsd: 0,
        count: 0,
        example: `${denial.tool}: ${denial.detail}`.replace(/: $/, ''),
        firstBy: new Map<string, Denial>(),
        pattern,
        perRun: new Map<number, number>(),
        settings: '',
        suggestion: '',
        workflows: [],
      };

      group.count += 1;
      group.costUsd += denial.costUsd ?? 0;
      sessionsOf.set(
        pattern,
        (sessionsOf.get(pattern) ?? new Set()).add(session)
      );

      group.perRun.set(id, (group.perRun.get(id) ?? 0) + 1);

      if (!group.workflows.includes(name)) {
        group.workflows.push(name);
      }

      if (!group.firstBy.has(file)) {
        group.firstBy.set(file, denial);
      }

      groups.set(pattern, group);
    }
  }

  return { groups, sessionsOf, stripped };
};

// The groups that repeat, each with its runs, the settings that judge it and the fix to suggest.
const reported = (
  { groups, sessionsOf }: Collected,
  settingsOf: (file: string) => Settings
): Group[] => {
  const repeating = new Set(
    [...sessionsOf]
      .filter(([, sessions]) => sessions.size >= REPEAT_RUNS)
      .map(([pattern]) => pattern)
  );

  return [...groups.values()]
    .filter(
      ({ count, pattern }) => repeating.has(pattern) || count >= REPEAT_COUNT
    )
    .sort((a, b) => b.count - a.count)
    .map(({ firstBy, perRun, ...group }) => {
      const rows = [...firstBy].map(([file, denial]) => ({
        file,
        status: statusOf(settingsOf(file), denial),
      }));

      return {
        ...group,
        // The busiest run first; of two as busy, the newer (a higher id).
        runs: [...perRun]
          .sort(([idA, a], [idB, b]) => b - a || idB - idA)
          .map(([id]) => id),
        settings: rows
          .map(({ file, status }) => `${file}: ${status}`)
          .join('; '),
        suggestion: [
          ...new Set(rows.map(({ status }) => suggestionOf(status))),
        ].join(' '),
      };
    });
};

export const summarise = (
  transcripts: Transcripts,
  settings: (file: string) => Settings
): Report => {
  // The audit reads each settings file once, because it runs the hook for each denial.
  const known = new Map<string, Settings>();
  const settingsOf = (file: string): Settings => {
    const read = known.get(file) ?? settings(file);

    known.set(file, read);

    return read;
  };
  const collected = collect(transcripts, settingsOf);

  return {
    costUsd: transcripts.reduce(
      (sum, { transcript }) => sum + (transcript.costUsd ?? 0),
      0
    ),
    denials: transcripts.reduce(
      (sum, { transcript }) => sum + transcript.denials.length,
      0
    ),
    deniedCostUsd: transcripts.reduce(
      (sum, { transcript }) =>
        transcript.denials.reduce(
          (all, { costUsd }) => all + (costUsd ?? 0),
          sum
        ),
      0
    ),
    deniedRunsCostUsd: transcripts
      .filter(({ transcript }) => transcript.denials.length > 0)
      .reduce((sum, { transcript }) => sum + (transcript.costUsd ?? 0), 0),
    groups: reported(collected, settingsOf),
    runs: transcripts.length,
    stripped: collected.stripped,
    turns: transcripts.reduce(
      (sum, { transcript }) => sum + (transcript.turns ?? 0),
      0
    ),
    unlinked: transcripts.reduce(
      (sum, { transcript }) =>
        sum +
        transcript.denials.filter(({ costUsd }) => costUsd === undefined)
          .length,
      0
    ),
  };
};

const cell = (text: string): string => inlineCode(text).replaceAll('|', '\\|');

const plain = (text: string): string => text.replaceAll('|', '\\|');

// How many `cd` commands the hook cut, in all and per workflow.
const strippedLine = ({ stripped }: Report): string => {
  const entries = Object.entries(stripped).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const counts = entries.map(([name, count]) => `${name} ${count}`).join(', ');
  const detail = entries.length > 0 ? `: ${counts}` : '';

  return `The hook cut a leading \`cd\` from ${total} commands${detail}.`;
};

// A table row. A capped row, for the issue, shows the first runs and the start of the example.
const rowOf = (
  repo: string,
  {
    costUsd,
    count,
    example,
    pattern,
    runs,
    settings,
    suggestion,
    workflows,
  }: Group,
  capped: boolean
): string => {
  const link = (id: number): string =>
    `[${id}](https://github.com/${repo}/actions/runs/${id})`;
  const shown = capped ? runs.slice(0, CAPPED_RUNS) : runs;
  const links = [
    ...shown.map(link),
    ...(shown.length < runs.length
      ? [`+${runs.length - shown.length} more`]
      : []),
  ].join(', ');
  const call =
    capped && example.length > CAPPED_EXAMPLE
      ? `${example.slice(0, CAPPED_EXAMPLE)}…`
      : example;

  return `| ${cell(pattern)} | ${workflows.join(', ')} | ${plain(settings)} | ${count} | $${costUsd.toFixed(2)} | ${links} | ${cell(call)} | ${plain(suggestion)} |`;
};

// The line under the table: what the issue omits and where the run page shows it. With no run page
// (a run outside GitHub Actions) and no dropped row, the issue has no line.
const noteOf = (dropped: number, runPage: string | undefined): string => {
  if (dropped > 0) {
    return runPage
      ? `${dropped} more patterns are on the [run page](${runPage}).`
      : `${dropped} more patterns were left out.`;
  }

  return runPage
    ? `The [run page](${runPage}) shows every run and the full examples.`
    : '';
};

const bodyOf = (
  report: Report,
  repo: string,
  since: Date,
  rows: string[],
  note: string
): string => {
  const average =
    report.runs === 0 ? 0 : Math.round(report.turns / report.runs);
  const share =
    report.deniedRunsCostUsd === 0
      ? 0
      : Math.round((report.deniedCostUsd / report.deniedRunsCostUsd) * 100);
  const unlinked =
    report.unlinked > 0
      ? ` ${report.unlinked} of ${report.denials} denials could not be linked to a turn and have no cost.`
      : '';

  return [
    `Permission denials in Claude runs since ${since.toISOString().slice(0, 10)}: ${report.runs} runs read, ${report.denials} denials, ${average} turns on average.`,
    '',
    `Cost, estimated at API prices: $${report.costUsd.toFixed(2)} for all runs read. The turns that made a denied call cost $${report.deniedCostUsd.toFixed(2)}, ${share}% of the $${report.deniedRunsCostUsd.toFixed(2)} the runs with denials cost. That is a lower bound: the turn after a denial is not counted.${unlinked}`,
    '',
    strippedLine(report),
    '',
    `These were denied in ${REPEAT_RUNS} or more runs, or ${REPEAT_COUNT} or more times:`,
    '',
    '| Denied | Workflows | Settings | Times | Cost | Runs | Example | Suggestion |',
    '| --- | --- | --- | ---: | ---: | --- | --- | --- |',
    ...rows,
    '',
    ...(note ? [note, ''] : []),
    'For each one, do one of these: allow it in `.github/agent/settings.json`; change `.github/agent/shared-ci.md` so that the agent does not try it again; leave it. For the code review, edit `.github/agent/review-settings.json` or `.github/agent/review.md`. For the unblock refresh, edit `.github/agent/refresh-settings.json` or `.github/agent/refresh.md`. The weekly audit rewrites this issue while it stays open. When you handle it, close this issue.',
  ].join('\n');
};

// The full table, for the run page: every row, every run link and the whole example.
const pageBody = (report: Report, repo: string, since: Date): string =>
  bodyOf(
    report,
    repo,
    since,
    report.groups.map(group => rowOf(repo, group, false)),
    ''
  );

// The capped table, for the issue. Rows fall from the bottom (the lowest counts) until the body fits.
export const issueBody = (
  report: Report,
  repo: string,
  since: Date,
  runPage?: string
): string => {
  const rows = report.groups.map(group => rowOf(repo, group, true));
  const bodyWith = (kept: number): string =>
    bodyOf(
      report,
      repo,
      since,
      rows.slice(0, kept),
      noteOf(rows.length - kept, runPage)
    );
  let kept = rows.length;

  while (kept > 0 && bodyWith(kept).length > BODY_LIMIT) {
    kept -= 1;
  }

  return bodyWith(kept);
};

// Updates the open audit issue or opens one, and says which.
const fileIssue = (gh: Gh, body: string): string => {
  const open: { number: number; title: string }[] = JSON.parse(
    gh([
      'issue',
      'list',
      '--state',
      'open',
      '--type',
      'Chore',
      '--json',
      'number,title',
    ])
  );
  const existing = open.find(({ title }) => title === ISSUE_TITLE);

  if (existing) {
    gh(['issue', 'edit', String(existing.number), '--body-file', '-'], body);

    return `Updated issue #${existing.number}.`;
  }

  // `gh issue create` prints the new issue's URL.
  const url = gh(
    [
      'issue',
      'create',
      '--title',
      ISSUE_TITLE,
      '--type',
      'Chore',
      '--label',
      'status: draft',
      '--body-file',
      '-',
    ],
    body
  ).trim();

  return url ? `Opened issue ${url}.` : 'Opened an issue.';
};

export const run = (
  { gh, now, readArtifact, settings, summary }: Deps,
  env: Record<string, string | undefined>
): number => {
  const repo = env.GH_REPO ?? '';

  if (!REPO.test(repo)) {
    console.error('Usage: denial-audit, with GH_REPO=<owner>/<repo> set');

    return 1;
  }

  const since = new Date(now.getTime() - DAYS * 24 * 60 * 60 * 1000);
  const withArtifacts = runsWithArtifacts(gh, repo);
  const transcripts = WORKFLOWS.flatMap(workflow =>
    recentRunIds(gh, workflow, since)
      .filter(id => !withArtifacts || withArtifacts.has(id))
      .flatMap(id =>
        readArtifact(id).flatMap(text => {
          const transcript = readSummary(text);

          return transcript ? [{ id, transcript, workflow }] : [];
        })
      )
  );
  const report = summarise(transcripts, settings);

  if (report.groups.length === 0) {
    const none = `No denial repeated in ${report.runs} runs since ${since.toISOString().slice(0, 10)}.`;

    console.log(none);
    summary(
      [
        '### Denial audit',
        '',
        `${none} ${report.denials} denials in all. Cost, estimated at API prices: $${report.costUsd.toFixed(2)} for all runs read. ${strippedLine(report)}`,
      ].join('\n')
    );

    return 0;
  }

  const runId = env.GITHUB_RUN_ID ?? '';
  const body = issueBody(
    report,
    repo,
    since,
    RUN_ID.test(runId)
      ? `https://github.com/${repo}/actions/runs/${runId}`
      : undefined
  );

  // The run page holds the full table before the issue call, which can fail.
  summary(['### Denial audit', '', pageBody(report, repo, since)].join('\n'));

  let done: string;

  try {
    done = fileIssue(gh, body);
  } catch (error) {
    const failed = `The issue call failed: ${String(error)}`;

    console.error(failed);
    summary(`\n${failed}`);

    return 1;
  }

  console.log(done);
  summary(`\n${done}`);

  return 0;
};

/* v8 ignore next 18 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  const gh: Gh = (args, input) =>
    // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep gh in a different folder
    execFileSync('gh', args, {
      encoding: 'utf8',
      input,
      maxBuffer: 16 * 1024 * 1024,
    });

  const page = process.env.GITHUB_STEP_SUMMARY;

  process.exitCode = run(
    {
      gh,
      now: new Date(),
      readArtifact: artifactReader(gh),
      settings: settingsReader('.github/agent'),
      summary: markdown => page && appendFileSync(page, `${markdown}\n`),
    },
    process.env
  );
}
