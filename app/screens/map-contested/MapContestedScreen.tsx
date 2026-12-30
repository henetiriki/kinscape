'use client';

import type { PolityRow } from '@ks/lib/domain/boundaries/lookup/types.ts';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { ClickPopup } from '@ks/app/components/overlays/ClickPopup';
import { AreasPanel, MapFrame, noop } from '@ks/app/screens/map-frame';
import { Credits } from '@ks/features/map/components/Credits';
import { PointDetails } from '@ks/features/map/components/PointDetails';
import { NO_RESULTS, PHONE_ROSS_RESULTS } from '@ks/lib/design/samples.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainRowsOf, oneLineName } from '@ks/lib/domain/pins/chain.mts';

/** A click or tap at Pretoria on 14 June 1901, where two claims hold the land (BND-04, MAP-07). */
const POINT = { latitude: -25.7459, longitude: 28.1878 };

/** The click point of the desktop board, in px. */
const BOARD_POINT = { x: 832, y: 353 };

/** The two claims at Pretoria, as the rows of a click. */
const CLAIMS: PolityRow[] = [
  {
    contested: true,
    name: 'South African Republic',
    polity: 'south-african-republic',
    type: 'republic',
  },
  {
    contested: true,
    name: 'Transvaal Colony',
    polity: 'transvaal-colony',
    type: 'colony',
  },
];

const CHAIN = chainRowsOf([
  {
    parents: [],
    rows: CLAIMS,
    validFrom: toDay('1901-06-14'),
    validTo: toDay('1901-06-15'),
  },
]);

/** The "Ross" list of the phone board, with one Place whose line names both claims. */
const SEARCH = {
  defaultOpen: true,
  defaultValue: 'Ross',
  empty: NO_RESULTS,
  onPick: noop,
  results: PHONE_ROSS_RESULTS.map(group =>
    group.id === 'places'
      ? {
          ...group,
          rows: [
            {
              id: 'place-1',
              kind: 'place' as const,
              props: {
                line: `Farm · ${oneLineName(CLAIMS)}`,
                name: 'Rossfontein',
              },
            },
          ],
        }
      : group
  ),
};

const chain = <ChainRows rows={CHAIN} />;

/**
 * The boards `map-contested` and `map-contested-phone`: the popup of a click, or the sheet of a tap, at
 * Pretoria on 14 June 1901. The look `search` is the board `map-search-contested`: the desktop bar holds
 * "Ross" with its list open, and a Place row names both claims. The design check hides the map of the
 * boards. Synthetic data throughout.
 */
export const MapContestedScreen = ({ look }: { look: 'click' | 'search' }) =>
  look === 'search' ? (
    <MapFrame panel={<AreasPanel />} search={SEARCH} />
  ) : (
    <MapFrame
      credits={phone =>
        phone ? undefined : (
          <Credits
            collapsible
            onOpenAttributions={noop}
            showPolities
            sources={[]}
          />
        )
      }
      details={<PointDetails chain={chain} onClose={noop} point={POINT} />}
      panel={<AreasPanel />}>
      {phone =>
        phone ? undefined : (
          <ClickPopup
            chain={chain}
            onAdd={noop}
            point={POINT}
            {...BOARD_POINT}
          />
        )
      }
    </MapFrame>
  );
