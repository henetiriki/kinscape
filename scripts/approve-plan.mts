import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Approval } from '#ks/scripts/types.ts';

// Usage: npm run plan:approve -- <plan file> <reviewer login> D1=A "D2=other: <text>"
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

type Answer = { id: string; text: string };

const parseAnswer = (arg: string, login: string): Answer | undefined => {
  const match = /^(D\d+)=(?:([a-z])|other:\s*(\S.*))$/i.exec(arg);

  if (!match) {
    return undefined;
  }

  const [, id, letter, other] = match;

  return {
    id: id.toUpperCase(),
    text: letter
      ? `**Answer: ${letter.toUpperCase()}** (@${login})`
      : `**Answer: Other:** ${other.trim()} (@${login})`,
  };
};

type Block = { end: number; id: string; start: number };

// Each decision runs from its `**D<n> · …**` line to the next one or section.
const findBlocks = (lines: string[]): Block[] => {
  const start = lines.findIndex(line => line === '## Decisions');
  const end = lines.findIndex(
    (line, index) => index > start && line.startsWith('## ')
  );
  const after = end < 0 ? lines.length : end;
  const stop = start < 0 ? 0 : after;
  const heads = lines
    .map((line, index) => ({ id: /^\*\*(D\d+) · /.exec(line)?.[1], index }))
    .filter(({ id, index }) => id !== undefined && index > start)
    .filter(({ index }) => index < stop);

  return heads.map(({ id, index }, i) => ({
    end: heads[i + 1]?.index ?? stop,
    id: id as string,
    start: index,
  }));
};

const record = (lines: string[], answers: Answer[]): string[] => {
  const result = [...lines];

  // Last block first, so earlier line numbers stay valid.
  for (const block of findBlocks(lines).reverse()) {
    const answer = answers.find(({ id }) => id === block.id);

    if (!answer) {
      continue;
    }

    const body = result.slice(block.start, block.end);
    const target = body.findIndex(
      line => line.startsWith('**Answer') || line.startsWith('Recommended:')
    );
    const kept = body.filter(
      (line, i) =>
        i === target ||
        !(line.startsWith('**Answer') || line.startsWith('Recommended:'))
    );

    if (target >= 0) {
      kept[kept.indexOf(body[target])] = answer.text;
    } else {
      const last = kept.findLastIndex(line => line.trim() !== '');

      kept.splice(last + 1, 0, '', answer.text);
    }

    result.splice(block.start, block.end - block.start, ...kept);
  }

  return result;
};

const optionsOf = (
  lines: string[],
  { end, start }: Block
): (string | undefined)[] =>
  lines.slice(start, end).map(line => /^- \*\*([A-Z])\.\*\*/.exec(line)?.[1]);

// The first letter that a line of each decision gives: `Recommended: B` or `**Answer: B**`.
const letters = (lines: string[], pattern: RegExp) =>
  new Map(
    findBlocks(lines).map(
      ({ end, id, start }): [string, string | undefined] => [
        id,
        lines
          .slice(start, end)
          .map(line => pattern.exec(line)?.[1])
          .find(letter => letter !== undefined),
      ]
    )
  );

const PREMISE = /^If (D\d+) is the recommended option/;

// An open decision takes its `Recommended:` letter. These decisions stay open:
// - a Blocking decision;
// - a decision with no letter, or with a letter that is no option;
// - a decision that starts "If D<k> is the recommended option", when the review answers D<k> with another option.
// `lines` holds the `Recommended:` lines that `answered` has lost beside an answer.
const recommend = (
  lines: string[],
  answered: string[],
  login: string
): Answer[] => {
  const advised = letters(lines, /^Recommended: ([A-Z])\b/);
  const chosen = letters(answered, /^\*\*Answer: ([A-Za-z]+)/);
  const refused = (body: string[]): boolean =>
    body.some(line => {
      const id = PREMISE.exec(line)?.[1];

      return (
        id !== undefined &&
        chosen.get(id) !== undefined &&
        chosen.get(id) !== advised.get(id)
      );
    });

  return findBlocks(answered).flatMap(block => {
    const body = answered.slice(block.start, block.end);
    const letter = advised.get(block.id);

    if (
      !letter ||
      chosen.get(block.id) !== undefined ||
      body.some(line => line.includes('**Blocking**')) ||
      refused(body) ||
      !optionsOf(answered, block).includes(letter)
    ) {
      return [];
    }

    const who = body[0].includes('Decides: PO') ? `${login} for the PO` : login;

    return [
      { id: block.id, text: `**Answer: ${letter}** (@${who}, recommended)` },
    ];
  });
};

// Records the answers (`D1=A`, `D2=other: <text>`), then the recommended option of each decision
// that is still open. It approves the plan if no decision is left open. With errors, it returns the text as it was.
export const approve = (
  text: string,
  login: string,
  args: string[],
  file: string
): Approval => {
  const lines = text.split('\n');
  const blocks = findBlocks(lines);
  const answers = args.map(arg => ({ answer: parseAnswer(arg, login), arg }));
  const errors = answers.flatMap(({ answer, arg }) => {
    if (!answer) {
      return [`${arg}: not D<n>=<letter> or D<n>=other: <text>`];
    }

    const block = blocks.find(({ id }) => id === answer.id);

    if (!block) {
      return [`${answer.id}: no such decision in ${file}`];
    }

    const letter = /^\*\*Answer: ([A-Z])\*\*/.exec(answer.text)?.[1];

    return letter && !optionsOf(lines, block).includes(letter)
      ? [`${answer.id}: ${letter} is not an option`]
      : [];
  });

  if (errors.length > 0) {
    return { errors, open: [], text };
  }

  const answered = record(
    lines,
    answers.map(({ answer }) => answer as Answer)
  );
  const recorded = record(answered, recommend(lines, answered, login));
  const open = findBlocks(recorded)
    .filter(
      ({ end, start }) =>
        !recorded.slice(start, end).some(line => line.startsWith('**Answer'))
    )
    .map(({ id }) => id);
  const status = open.length === 0 ? 'approved' : undefined;

  return {
    errors,
    open,
    text: recorded
      .map(line =>
        status ? line.replace(/^(- \*\*Status:\*\* ).*$/, `$1${status}`) : line
      )
      .join('\n'),
  };
};

export const run = (root: string, args: string[]): number => {
  const [file, rawLogin, ...rest] = args;
  const login = rawLogin?.replace(/^@/, '');

  if (!file || !login || !LOGIN.test(login)) {
    console.error(
      'Usage: plan:approve <plan file> <reviewer login> [D<n>=<letter> | "D<n>=other: <text>"]...'
    );

    return 1;
  }

  const path = resolve(root, file);
  const result = approve(readFileSync(path, 'utf8'), login, rest, file);

  if (result.errors.length > 0) {
    result.errors.forEach(error => console.error(error));

    return 1;
  }

  writeFileSync(path, result.text);

  if (result.open.length > 0) {
    console.error(
      `Open decisions: ${result.open.join(', ')}. Status stays draft.`
    );

    return 1;
  }

  return 0;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(process.cwd(), process.argv.slice(2));
}
