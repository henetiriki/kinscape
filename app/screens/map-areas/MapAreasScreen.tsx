'use client';

import type { panelTab } from '@ks/features/map/components/MapPanel';
import type { FilterPeople } from '@ks/features/map/types';
import type { Source } from '@ks/lib/domain/boundaries/types.ts';
import type { PinFilters } from '@ks/lib/domain/pins/types.ts';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { ClickPopup } from '@ks/app/components/overlays/ClickPopup';
import { BoardGroups, MapFrame, noop } from '@ks/app/screens/map-frame';
import { Credits } from '@ks/features/map/components/Credits';
import { Legend } from '@ks/features/map/components/Legend';
import { panelTabs } from '@ks/features/map/components/MapPanel';
import { MapSheet } from '@ks/features/map/components/MapSheet';
import { Panel } from '@ks/features/map/components/Panel';
import { PointDetails } from '@ks/features/map/components/PointDetails';
import { LAYER_GROUPS, PINS_GROUP } from '@ks/lib/design/samples.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { DRAWN_LEGEND_ROWS } from '@ks/lib/ui/legend.mts';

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

/** The rows of the boards: the areas are on, and the date shows 3 Pins. */
const GROUPS = [
  {
    heading: 'Boundaries',
    rows: [
      LAYER_GROUPS[0].rows[0],
      {
        checked: true,
        description: 'Approximate areas on the Map date.',
        id: 'areas',
        label: 'African polities',
      },
    ],
  },
  {
    ...PINS_GROUP,
    rows: PINS_GROUP.rows.map(row =>
      row.id === 'pins'
        ? { ...row, description: '3 of 214 shown on this date' }
        : row
    ),
  },
];

/** Two active filters, so the badge of "Filters" shows 2. */
const FILTERS: PinFilters = {
  ...NO_FILTERS,
  branch: 'descendants',
  branchPerson:
    '01900000-0000-7000-9000-0000000000b1' as PinFilters['branchPerson'],
  surnames: ['Rossouw'],
};

/* v8 ignore next -- the sheet opens on "Layers", which reads no people */
const PEOPLE = {} as FilterPeople;

const BODY_ID = 'map-panel-body';

const chain = <ChainRows rows={CHAIN} />;

const legend = <Legend rows={DRAWN_LEGEND_ROWS} />;

/** The phone board `map-areas-layers-phone`: the Layers sheet open over the map. */
const LayersLook = () => (
  <>
    <MapFrame day={DAY} />
    <MapSheet
      layers={<BoardGroups groups={GROUPS} />}
      legend={legend}
      onChange={noop}
      onClose={noop}
      onSelect={noop as (tab: ReturnType<typeof panelTab>) => void}
      open
      people={PEOPLE}
      selected='layers'
      value={FILTERS}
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
    panel={
      <Panel
        bodyId={BODY_ID}
        end={legend}
        gap='m'
        label='Layers and filters'
        onSelect={noop}
        selected='layers'
        tabs={panelTabs(FILTERS, BODY_ID)}>
        <BoardGroups groups={GROUPS} />
      </Panel>
    }>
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
