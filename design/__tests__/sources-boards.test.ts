import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { SOURCES_WORDS } from '@ks/features/map/components/sourcesWords';
import { BOARD_DIR } from '@ks/scripts/design-export.mts';

const read = (file: string) =>
  readFileSync(join(process.cwd(), BOARD_DIR, file), 'utf8');

// A board cannot import a file of the app, so `board-helpers.js` holds a copy of the Sources dialog's words and rows.
const helpers = read('board-helpers.js');
const dialog = () =>
  JSON.parse(/^[ \t]*const SOURCES_DIALOG = (\{.*\});$/m.exec(helpers)![1]);

// The narrow credits board and the landscape board need only the rows: their Credits reads the attribution of each source.
it.each(['Map-credits-narrow', 'Map-phone-landscape'])(
  'the %s board holds the rows of the Sources dialog',
  name => {
    expect(helpers).toMatch(
      /const mapCredits = .*sources: SOURCES_DIALOG\.sources/
    );
    expect(read(`${name}.dc.html`)).toMatch(/\bmapCredits\(/);
    expect(dialog().sources).toEqual(sources.sources);
  }
);

it.each(['Map', 'Map-phone-states'])(
  'the %s board holds the words and the rows of the Sources dialog',
  name => {
    expect(helpers).toMatch(
      /const \{ sources, \.\.\.words \} = SOURCES_DIALOG;/
    );
    expect(read(`${name}.dc.html`)).toMatch(/\bsourcesDialog\(/);
    expect(dialog()).toEqual({
      ...SOURCES_WORDS,
      sources: sources.sources,
    });
  }
);
