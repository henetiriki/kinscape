import type { ReactElement } from 'react';

import { beforeAll, describe, expect, it } from 'vitest';

import type { Page } from '@ks/design/__tests__/board-page';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { boardPage, read } from '@ks/design/__tests__/board-page';
import { SOURCES_WORDS } from '@ks/features/map/components/sourcesWords';
import { BOARD_DIR } from '@ks/scripts/design-export.mts';

type Board = {
  mapCredits: () => ReactElement<{ sources: typeof sources.sources }>;
  sourcesDialog: (
    form: string,
    place: object
  ) => ReactElement<{ children: ReactElement }>;
};

const board = (name: string) => read(`${BOARD_DIR}/${name}.dc.html`);

// NFR-08
describe('the Sources dialog and credits of the boards', () => {
  let page: Page;
  let helpers: Board;

  // A board cannot import a file of the app, so `board-helpers.js` holds the words of the Sources dialog and a sample of rows.
  // The components are named stand-ins: the test reads the props that a board gives them.
  beforeAll(() => {
    page = boardPage();
    page.KinScape = {
      Credits: function Credits() {
        return null;
      },
      DialogPanel: function DialogPanel() {
        return null;
      },
      SourcesList: function SourcesList() {
        return null;
      },
    };
    helpers = page.KinScapeBoard as unknown as Board;
  });

  it.each(['Map-credits-narrow', 'Map-phone-landscape'])(
    'the %s board calls mapCredits',
    name => {
      expect(board(name)).toMatch(/\bmapCredits\(/);
    }
  );

  it.each(['Map', 'Map-phone-states'])(
    'the %s board calls sourcesDialog',
    name => {
      expect(board(name)).toMatch(/\bsourcesDialog\(/);
    }
  );

  it('gives the credits line the layer and attribution of each row of data/sources.json', () => {
    const pick = ({
      attribution,
      layer,
    }: {
      attribution: string;
      layer: string;
    }) => ({ attribution, layer });

    expect(helpers.mapCredits().props.sources.map(pick)).toEqual(
      sources.sources.map(pick)
    );
  });

  it('gives the dialog the words of the Sources dialog', () => {
    // The child of the positioning box is the DialogPanel: its words are its props.
    const panel = helpers.sourcesDialog('centred', {}).props.children;

    expect(panel.props).toMatchObject(SOURCES_WORDS);
  });
});
