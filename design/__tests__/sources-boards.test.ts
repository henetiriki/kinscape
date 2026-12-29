import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { SOURCES_WORDS } from '@ks/features/map/components/sourcesWords';
import { BOARD_DIR } from '@ks/scripts/design-export.mts';

// A board cannot import a file of the app, so each board holds its own copy of the Sources dialog's words and rows.
const LINE = /^[ \t]*const SOURCES_DIALOG = (\{.*\});$/m;

// The narrow credits board and the landscape board need only the rows: their Credits reads the attribution of each source.
const ROWS = /^[ \t]*const SOURCES = (\[.*\]);$/m;

// The JSON of the line that `line` matches in a board, or `undefined` when the board has no such line.
const jsonOf = (name: string, line: RegExp) => {
  const board = readFileSync(
    join(process.cwd(), BOARD_DIR, `${name}.dc.html`),
    'utf8'
  );

  return line.exec(board)?.[1];
};

it.each(['Map-credits-narrow', 'Map-phone-landscape'])(
  'the %s board holds the rows of the Sources dialog',
  name => {
    const json = jsonOf(name, ROWS);

    expect(json, `${name}.dc.html has no SOURCES line`).toBeDefined();
    expect(JSON.parse(json!), `${name}.dc.html`).toEqual(sources.sources);
  }
);

it.each(['Map', 'Map-phone-states'])(
  'the %s board holds the words and the rows of the Sources dialog',
  name => {
    const json = jsonOf(name, LINE);

    expect(json, `${name}.dc.html has no SOURCES_DIALOG line`).toBeDefined();
    expect(JSON.parse(json!), `${name}.dc.html`).toEqual({
      ...SOURCES_WORDS,
      sources: sources.sources,
    });
  }
);
