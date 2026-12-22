'use client';

import type { SaveNamesResult } from '@ks/features/people';
import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type { NameRow } from '@ks/lib/domain/places/types.ts';

import { PlacedPinPopup } from '@ks/app/components/overlays/PinPopup';
import { FARM, MapFrame, noop } from '@ks/app/screens/map-frame';
import { popupOf } from '@ks/app/screens/map-pin-popup/MapPinPopupScreen';
import { PlaceNamesDialog } from '@ks/features/people';
import { CHAIN_DATE } from '@ks/lib/design/samples.mts';
import { EMPTY_ROW } from '@ks/lib/domain/places/name-rows.mts';

const PLACE = '01900000-0000-7000-a000-0000000000c1' as PlaceId;

/** The two names of Port Elizabeth, as the boards draw them. Synthetic. */
const NAMED: NameRow[] = [
  { from: '1820', name: 'Port Elizabeth', to: '2021' },
  { from: '2021', name: 'Gqeberha', to: '' },
];

/** The stand-in saves. A screen has no Tree, so each answers as the state of its board needs. */
const SAVES = {
  conflict: async (): Promise<SaveNamesResult> => ({
    error: 'conflict',
    ok: false,
  }),
  failed: async (): Promise<SaveNamesResult> => {
    throw new Error('The save failed.');
  },
  // The state never presses Save here. A save that never answers is a safe default.
  held: (): Promise<SaveNamesResult> => new Promise(() => {}),
};

/** The rows and the save of each look. `empty` is a Place with no name: one empty row. */
const LOOKS = {
  conflict: { rows: NAMED, save: SAVES.conflict },
  empty: { rows: [EMPTY_ROW], save: SAVES.held },
  errors: {
    rows: [EMPTY_ROW, { from: '1850', name: 'Gqeberha', to: '1820' }],
    save: SAVES.held,
  },
  leave: { rows: NAMED, save: SAVES.held },
  names: { rows: NAMED, save: SAVES.held },
  'save-failed': { rows: NAMED, save: SAVES.failed },
};

/**
 * The map screen's frame on 1950-01-01 with the "Place names" dialog open over the sea colour. A
 * desktop draws the popup of the Place behind it, as each board does. The `empty` look has the
 * unnamed Place. A state of `e2e/design-states.ts` presses Save or Cancel for the looks that need
 * it. Synthetic data throughout.
 */
export const PlaceNamesScreen = ({ look }: { look: keyof typeof LOOKS }) => {
  const { rows, save } = LOOKS[look];
  const popup = popupOf(look === 'empty' ? 'place-unnamed' : 'place');

  return (
    <>
      <MapFrame day={CHAIN_DATE}>
        {phone =>
          phone ? undefined : (
            <PlacedPinPopup
              {...popup}
              {...FARM.desktop}
              onName={noop}
              place={{ ...popup.place, onOpen: noop }}
            />
          )
        }
      </MapFrame>
      <PlaceNamesDialog
        onClose={noop}
        placeId={PLACE}
        reload={async () => ({ names: [], version: 1 })}
        rows={rows}
        save={save}
        version={1}
      />
    </>
  );
};
