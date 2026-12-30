'use client';

import type { panelTab } from '@ks/features/map/components/MapPanel';
import type { FilterPeople } from '@ks/features/map/types';
import type { Source } from '@ks/lib/domain/boundaries/types.ts';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { ClickPopup } from '@ks/app/components/overlays/ClickPopup';
import {
  AREAS_FILTERS,
  AREAS_GROUPS,
  AREAS_LEGEND,
  AreasPanel,
  BoardGroups,
  MapFrame,
  noop,
} from '@ks/app/screens/map-frame';
import { Credits } from '@ks/features/map/components/Credits';
import { MapSheet } from '@ks/features/map/components/MapSheet';
import { PointDetails } from '@ks/features/map/components/PointDetails';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';

/** The Map date of the three `areas` boards. */
const DAY = toDay('1820-06-01');

/** A click or tap in the Tyhume valley, where the colony and the Ngqika area both hold the point (MAP-07). */
const POINT = { latitude: -32.66, longitude: 26.63 };
const CHAIN = [
  { name: 'Cape Colony (British)', type: 'Colony' },
  { name: 'Gaika (Ngqika)', type: AREA_TYPE_TEXT },
];

/** The click point of the desktop board, in px. */
const BOARD_POINT = { x: 1157, y: 512 };

/* v8 ignore next -- the sheet opens on "Layers", which reads no people */
const PEOPLE = {} as FilterPeople;

const chain = <ChainRows rows={CHAIN} />;

/** The phone board `map-areas-layers-phone`: the Layers sheet open over the map. */
const LayersLook = () => (
  <>
    <MapFrame day={DAY} />
    <MapSheet
      layers={<BoardGroups groups={AREAS_GROUPS} />}
      legend={AREAS_LEGEND}
      onChange={noop}
      onClose={noop}
      onSelect={noop as (tab: ReturnType<typeof panelTab>) => void}
      open
      people={PEOPLE}
      selected='layers'
      value={AREAS_FILTERS}
    />
  </>
);

/** The boards `map-areas` and `map-areas-phone`: the popup of a click, or the sheet of a tap. */
const ClickLook = ({ sources }: { sources: Source[] }) => (
  <MapFrame
    contestedCount={0}
    credits={phone =>
      phone ? undefined : (
        <Credits
          collapsible
          onOpenAttributions={noop}
          showPolities
          sources={sources}
        />
      )
    }
    day={DAY}
    details={<PointDetails chain={chain} onClose={noop} point={POINT} />}
    panel={<AreasPanel />}>
    {phone =>
      phone ? undefined : (
        <ClickPopup chain={chain} onAdd={noop} point={POINT} {...BOARD_POINT} />
      )
    }
  </MapFrame>
);

/**
 * The map screen's frame on 1820-06-01 over the sea colour, with the African areas in the Layers panel
 * and the Legend. The design check hides the map of the boards. Synthetic data throughout.
 */
export const MapAreasScreen = ({
  look,
  sources = [],
}: {
  look: 'click' | 'layers';
  sources?: Source[];
}) => (look === 'layers' ? <LayersLook /> : <ClickLook sources={sources} />);
