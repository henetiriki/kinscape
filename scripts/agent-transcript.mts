// Summarises a Claude run from two sources. claude-code-action leaves the events of a finished run in
// claude-execution-output.json. Claude Code writes a session log under ~/.claude/projects/, with a
// time on each line. The log gives the durations, and the whole summary of a run that stopped.
// A run uploads the summary. The run summary and the weekly denial audit read it.

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

import type { Transcript } from '#ks/scripts/types.ts';

type Block = {
  id?: string;
  input?: Record<string, unknown>;
  name?: string;
  text?: string;
  tool_use_id?: string;
  type?: string;
};

type Event = {
  cwd?: string;
  duration_ms?: number;
  message?: { content?: Block[]; id?: string; model?: string; usage?: Usage };
  model?: string;
  modelUsage?: Record<string, { costUSD?: number; outputTokens?: number }>;
  num_turns?: number;
  permission_denials?: {
    tool_input?: Record<string, unknown>;
    tool_name?: string;
    tool_use_id?: string;
  }[];
  permissionDecision?: { decision?: string };
  result?: string;
  subtype?: string;
  timestamp?: string;
  tool_use_id?: string;
  total_cost_usd?: number;
  type?: string;
  usage?: Usage;
};

type Turn = { calls: Set<string>; model: string; usage: Usage };

type Usage = {
  cache_creation?: {
    ephemeral_1h_input_tokens?: number;
    ephemeral_5m_input_tokens?: number;
  };
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  input_tokens?: number;
  output_tokens?: number;
};

// A turn's weight is its tokens times the API price ratios: input 1, cache write 1.25 (1-hour
// writes 2), cache read 0.1, output 5. Only the ratios matter: they split a run's real cost.
// `outputScale` corrects the event's `output_tokens`, which is a snapshot taken as the turn began.
const weightOf = (usage: Usage, outputScale: number): number => {
  const hour = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const write = usage.cache_creation
    ? (usage.cache_creation.ephemeral_5m_input_tokens ?? 0)
    : (usage.cache_creation_input_tokens ?? 0);

  return (
    (usage.input_tokens ?? 0) +
    write * 1.25 +
    hour * 2 +
    (usage.cache_read_input_tokens ?? 0) * 0.1 +
    (usage.output_tokens ?? 0) * outputScale * 5
  );
};

// A message's blocks. The content of a user message in a session log can be a string.
const contentOf = ({ message }: Event): Block[] =>
  Array.isArray(message?.content) ? message.content : [];

const assistantBlocks = (events: Event[]): Block[] =>
  events.filter(({ type }) => type === 'assistant').flatMap(contentOf);

const toolBlocks = (events: Event[]): Block[] =>
  assistantBlocks(events).filter(({ type }) => type === 'tool_use');

// The turns of a run: the assistant events sharing one message id count once, as each repeats the
// turn's usage.
const turnsOf = (events: Event[]): Turn[] => {
  const turns = new Map<string, Turn>();

  for (const { message } of events.filter(({ type }) => type === 'assistant')) {
    if (!message?.id) {
      continue;
    }

    const turn = turns.get(message.id) ?? {
      calls: new Set<string>(),
      model: message.model ?? '',
      usage: message.usage ?? {},
    };

    for (const block of message.content ?? []) {
      if (block.type === 'tool_use' && block.id) {
        turn.calls.add(block.id);
      }
    }

    turns.set(message.id, turn);
  }

  return [...turns.values()];
};

// What each turn cost: its share of its model's cost in `modelUsage`, else of the run's total. The
// events' `output_tokens` are scaled so the turns sum to the output tokens the result reports.
const turnCosts = (turns: Turn[], result: Event | undefined): number[] =>
  turns.map(turn => {
    const used = result?.modelUsage?.[turn.model];
    const [cost, output, peers] =
      used?.costUSD === undefined
        ? [result?.total_cost_usd, result?.usage?.output_tokens, turns]
        : [
            used.costUSD,
            used.outputTokens,
            turns.filter(({ model }) => model === turn.model),
          ];
    const seen = peers.reduce(
      (sum, { usage }) => sum + (usage.output_tokens ?? 0),
      0
    );
    const scale = output === undefined || seen === 0 ? 1 : output / seen;
    const total = peers.reduce(
      (sum, { usage }) => sum + weightOf(usage, scale),
      0
    );

    return total === 0 || cost === undefined
      ? 0
      : (cost * weightOf(turn.usage, scale)) / total;
  });

// Each denial's cost: its turn's share, split between that turn's denied calls.
const costDenials = (
  denials: NonNullable<Event['permission_denials']>,
  events: Event[],
  result: Event | undefined
): (number | undefined)[] => {
  const turns = turnsOf(events);
  const costs = turnCosts(turns, result);
  const turnOf = (id?: string): number =>
    id === undefined ? -1 : turns.findIndex(({ calls }) => calls.has(id));
  const places = denials.map(({ tool_use_id }) => turnOf(tool_use_id));

  return places.map(at =>
    at < 0 ? undefined : costs[at] / places.filter(place => place === at).length
  );
};

// What a denied call was trying to do, on one line: the command, else the file, else nothing.
const detailOf = (input: Record<string, unknown> | undefined): string => {
  const value = input?.command ?? input?.file_path ?? '';

  return String(value).replace(/\s+/g, ' ').trim().slice(0, 200);
};

// The start of a Bash call that the hook cuts: `cd <dir>`, then `;` or `&&`, and the blanks after it.
export const leadingCd = (dir: string): RegExp =>
  new RegExp(
    `^\\s*cd\\s+["']?${dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']?\\s*(;|&&)\\s*`
  );

// The Bash calls the hook cut a `cd` from: they start with `cd <dir>` then `;` or `&&`, and weren't
// denied (a denied call never ran, so nothing was cut).
const countStripped = (
  events: Event[],
  dir: string | undefined,
  denied: Set<string | undefined>
): number => {
  if (!dir) {
    return 0;
  }

  const start = leadingCd(dir);

  return toolBlocks(events).filter(
    ({ id, input, name }) =>
      name === 'Bash' &&
      !denied.has(id) &&
      start.test(String(input?.command ?? ''))
  ).length;
};

// Text as inline code in Markdown; a backtick inside it would end the span, so it becomes a quote.
export const inlineCode = (text: string): string =>
  `\`${text.replaceAll('`', "'")}\``;

const toolCounts = (events: Event[]): Record<string, number> => {
  const tools: Record<string, number> = {};

  for (const block of toolBlocks(events)) {
    if (block.name) {
      const first = detailOf(block.input).split(' ')[0];
      const key = block.name === 'Bash' && first ? `Bash:${first}` : block.name;

      tools[key] = (tools[key] ?? 0) + 1;
    }
  }

  return tools;
};

const timeOf = ({ timestamp }: Event): number | undefined => {
  const time = Date.parse(timestamp ?? '');

  return Number.isNaN(time) ? undefined : time;
};

const setFirst = (
  times: Map<string, number>,
  id: string | undefined,
  time: number
): void => {
  if (id !== undefined && !times.has(id)) {
    times.set(id, time);
  }
};

// When each tool call ended: the time of its `tool_result` block. A line with a top-level id counts
// for a call with no block, unless it is the permission line that allows the call.
const resultTimes = (events: Event[]): Map<string, number> => {
  const blocks = new Map<string, number>();
  const lines = new Map<string, number>();

  for (const event of events) {
    const time = timeOf(event);

    if (time === undefined) {
      continue;
    }

    for (const { tool_use_id } of contentOf(event)) {
      setFirst(blocks, tool_use_id, time);
    }

    if (event.permissionDecision?.decision !== 'allow') {
      setFirst(lines, event.tool_use_id, time);
    }
  }

  return new Map([...lines, ...blocks]);
};

// The time from each call's line to its end, for each call that has both.
const durationsOf = (events: Event[]): Map<string, number> => {
  const ended = resultTimes(events);
  const durations = new Map<string, number>();

  for (const event of events.filter(({ type }) => type === 'assistant')) {
    const start = timeOf(event);

    for (const { id } of contentOf(event)) {
      const end = ended.get(id ?? '');

      if (id && start !== undefined && end !== undefined) {
        durations.set(id, end - start);
      }
    }
  }

  return durations;
};

// Each Bash call in order, with the duration that `durations` has for it.
const commandsOf = (
  events: Event[],
  durations: Map<string, number>
): Transcript['commands'] =>
  toolBlocks(events)
    .filter(({ name }) => name === 'Bash')
    .map(({ id, input }) => {
      const durationMs = durations.get(id ?? '');

      return {
        command: detailOf(input),
        ...(durationMs === undefined ? {} : { durationMs }),
      };
    });

const parseEvents = (text: string): Event[] | undefined => {
  let events: unknown;

  try {
    events = JSON.parse(text);
  } catch {
    return undefined;
  }

  return Array.isArray(events) ? (events as Event[]) : undefined;
};

/** `logged` has the duration of each call by its id, for events with no time. */
export const parseTranscript = (
  text: string,
  logged = new Map<string, number>()
): Transcript | undefined => {
  const list = parseEvents(text);

  if (!list) {
    return undefined;
  }

  const init = list.find(
    ({ subtype, type }) => type === 'system' && subtype === 'init'
  );
  const result = list.findLast(({ type }) => type === 'result');
  const tools = toolCounts(list);
  const denied = result?.permission_denials ?? [];
  const costs = costDenials(denied, list, result);

  return {
    commands: commandsOf(list, new Map([...logged, ...durationsOf(list)])),
    costUsd: result?.total_cost_usd,
    denials: denied.map((denial, at) => ({
      costUsd: costs[at],
      detail: detailOf(denial.tool_input),
      tool: denial.tool_name ?? 'unknown',
    })),
    durationMs: result?.duration_ms,
    finalText: result?.result ?? '',
    model: init?.model,
    outcome: result?.subtype ?? 'no result',
    stripped: countStripped(
      list,
      init?.cwd,
      new Set(denied.map(({ tool_use_id }) => tool_use_id))
    ),
    tools,
    turns: result?.num_turns,
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// The events of a session log (one JSON object per line). The function skips a line that does not
// parse: a stopped run can end on a part line.
const sessionEvents = (text: string): Event[] =>
  text.split('\n').flatMap(line => {
    try {
      const value: unknown = JSON.parse(line);

      return isRecord(value) ? [value as Event] : [];
    } catch {
      return [];
    }
  });

const rejects = (list: Event[]): Event[] =>
  list.filter(
    ({ permissionDecision }) => permissionDecision?.decision === 'reject'
  );

// The denials of a session log: each call that a `reject` line names, with no cost.
const logDenials = (list: Event[]): Transcript['denials'] => {
  const blocks = new Map(
    toolBlocks(list).map(block => [block.id ?? '', block] as const)
  );

  return rejects(list).map(({ tool_use_id }) => {
    const block = blocks.get(tool_use_id ?? '');

    return {
      costUsd: undefined,
      detail: detailOf(block?.input),
      tool: block?.name ?? 'unknown',
    };
  });
};

const lastText = (list: Event[]): string =>
  assistantBlocks(list).findLast(({ text, type }) => type === 'text' && text)
    ?.text ?? '';

// A run that stopped has no result event, so its session log gives these values:
// - the model;
// - the turns (different assistant message ids);
// - the denials and the final text;
// - the time from the first line to the last.
// The cost is unknown.
export const parseSessionLog = (text: string): Transcript | undefined => {
  const list = sessionEvents(text);

  if (list.length === 0) {
    return undefined;
  }

  const assistants = list.filter(({ type }) => type === 'assistant');
  const times = list.flatMap(event => timeOf(event) ?? []);
  const rejected = new Set(rejects(list).map(({ tool_use_id }) => tool_use_id));

  return {
    commands: commandsOf(list, durationsOf(list)),
    costUsd: undefined,
    denials: logDenials(list),
    durationMs:
      times.length === 0
        ? undefined
        : times.reduce((a, b) => Math.max(a, b)) -
          times.reduce((a, b) => Math.min(a, b)),
    finalText: lastText(list),
    model: assistants.find(({ message }) => message?.model)?.message?.model,
    outcome: 'no result',
    stripped: countStripped(list, list.find(({ cwd }) => cwd)?.cwd, rejected),
    tools: toolCounts(list),
    turns: new Set(assistants.flatMap(({ message }) => message?.id ?? [])).size,
  };
};

const numberOrUndefined = (value: unknown): number | undefined =>
  typeof value === 'number' ? value : undefined;

// Reads the summary `run` uploads. A transcript array, which runs before the summary uploaded, gives
// nothing (plan C415, D1).
export const readSummary = (text: string): Transcript | undefined => {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }

  if (
    !isRecord(value) ||
    !Array.isArray(value.denials) ||
    !value.denials.every(isRecord) ||
    typeof value.finalText !== 'string' ||
    typeof value.outcome !== 'string' ||
    !isRecord(value.tools)
  ) {
    return undefined;
  }

  return {
    // Summaries uploaded before the commands list have none.
    commands: (Array.isArray(value.commands) ? value.commands : [])
      .filter(isRecord)
      .filter(({ command }) => typeof command === 'string')
      .map(({ command, durationMs }) => ({
        command: String(command),
        ...(typeof durationMs === 'number' ? { durationMs } : {}),
      })),
    costUsd: numberOrUndefined(value.costUsd),
    denials: value.denials.map(({ costUsd, detail, tool }) => ({
      costUsd: numberOrUndefined(costUsd),
      detail: String(detail ?? ''),
      tool: String(tool ?? 'unknown'),
    })),
    durationMs: numberOrUndefined(value.durationMs),
    finalText: value.finalText,
    model: typeof value.model === 'string' ? value.model : undefined,
    outcome: value.outcome,
    // Summaries uploaded before the hook have no count.
    stripped: numberOrUndefined(value.stripped) ?? 0,
    tools: Object.fromEntries(
      Object.entries(value.tools).filter(
        (entry): entry is [string, number] => typeof entry[1] === 'number'
      )
    ),
    turns: numberOrUndefined(value.turns),
  };
};

// The text of the newest `*.jsonl` file one level under the projects folder, or none.
const readNewestLog = (projects: string): string => {
  if (!existsSync(projects)) {
    return '';
  }

  const newest = readdirSync(projects, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .flatMap(({ name }) =>
      readdirSync(join(projects, name))
        .filter(file => file.endsWith('.jsonl'))
        .map(file => join(projects, name, file))
    )
    .map(path => ({ path, time: statSync(path).mtimeMs }))
    .sort((a, b) => b.time - a.time)[0];

  return newest ? readFileSync(newest.path, 'utf8') : '';
};

// Writes the transcript's summary, the only part of a run that is uploaded: the transcript holds
// every tool result, so any token a command printed. A file already there is removed first, and
// no transcript writes nothing. The summary is scanned before upload, so it has one field per line, and no
// `gitleaks:allow`, which makes gitleaks skip its line.
// The projects folder is optional, because a caller on an older pin passes two arguments. The script
// reads the newest session log one level under it.
// Usage: node scripts/agent-transcript.mts <claude-execution-output.json> <summary.json> [<projects folder>]
export const run = (args: string[]): number => {
  const [input, output, projects] = args;

  if (!input || !output) {
    console.error(
      'Usage: agent-transcript <claude-execution-output.json> <summary.json> [<projects folder>]'
    );

    return 1;
  }

  rmSync(output, { force: true });

  const log = projects ? readNewestLog(projects) : '';
  const finished = existsSync(input)
    ? parseTranscript(
        readFileSync(input, 'utf8'),
        durationsOf(sessionEvents(log))
      )
    : undefined;
  const stopped = !finished || finished.outcome === 'no result';
  const transcript = (stopped ? parseSessionLog(log) : undefined) ?? finished;

  if (transcript) {
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(
      output,
      JSON.stringify(transcript, null, 2).replaceAll(
        'gitleaks:allow',
        'gitleaks-allow'
      )
    );
  }

  return 0;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2));
}
