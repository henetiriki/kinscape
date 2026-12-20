'use client';

import {
  AtPoint,
  BoardGroups,
  MapFrame,
  noop,
} from '@ks/app/screens/map-frame';
import { OceanGroup } from '@ks/features/map/components/CountMarker';
import { Legend } from '@ks/features/map/components/Legend';
import { Panel } from '@ks/features/map/components/Panel';
import { PersonPanel } from '@ks/features/map/components/PersonPanel';
import {
  ANNA,
  ANNA_UNMAPPED,
  LAYER_GROUPS,
  LISTED_PINS,
  MARIA,
  MARIA_BAPTISM_INFERRED,
  MARIA_INFERRED,
  panelTabs,
} from '@ks/lib/design/samples.mts';
import { EVENT_WINDOW_YEARS } from '@ks/lib/domain/pins/shown.mts';
import { LEGEND_ROWS } from '@ks/lib/ui/legend.mts';

/** The panel of `map-legend-no-place`: the Pins group and the Legend with each row, and no Boundaries group. */
const LegendPanel = () => (
  <Panel
    bodyId='map-panel-body'
    end={<Legend rows={LEGEND_ROWS} />}
    gap='m'
    label='Layers and filters'
    onSelect={noop}
    selected='layers'
    tabs={panelTabs('map-panel-body').map(tab =>
      tab.count === undefined ? tab : { ...tab, count: 2 }
    )}>
    <BoardGroups
      groups={LAYER_GROUPS.filter(({ heading }) => heading !== 'Boundaries')}
    />
  </Panel>
);

/**
 * The Person panel of `person-panel-no-place` (Maria: a Birth, then a Baptism and a Death with the
 * Place inferred from the Birth) and of `person-panel-unmapped` (Anna: two Unmapped pins).
 */
const PersonLook = ({ look }: { look: 'person' | 'unmapped' }) => (
  <PersonPanel
    onClose={noop}
    onEdit={noop}
    onSelect={noop}
    view={{
      pins:
        look === 'person'
          ? {
              person: MARIA,
              pins: [LISTED_PINS[0], MARIA_BAPTISM_INFERRED, MARIA_INFERRED],
              unmapped: [],
            }
          : { person: ANNA, pins: [], unmapped: ANNA_UNMAPPED },
      state: 'loaded',
    }}
    years={EVENT_WINDOW_YEARS}
  />
);

const panelOf = (look: 'legend' | 'map' | 'ocean' | 'person' | 'unmapped') => {
  if (look === 'legend') return <LegendPanel />;

  return look === 'person' || look === 'unmapped' ? (
    <PersonLook look={look} />
  ) : undefined;
};

/** Where the board `map-ocean-group` draws the group, in the pixels of the board. */
const OCEAN = { x: 720, y: 240 };

/**
 * The map frame of the boards `map-pin-inferred`, `map-legend-no-place`, `map-ocean-group`,
 * `person-panel-no-place` and `person-panel-unmapped`. The map svg of the first and the last board
 * draws its marks, and the design check masks it. The look of `map` is the frame, and the look of
 * `ocean` adds the group of 3 at its point. `person` and `unmapped` fill the panel with a Person
 * panel. Synthetic data throughout.
 */
export const MapNoPlaceScreen = ({
  look,
}: {
  look: 'legend' | 'map' | 'ocean' | 'person' | 'unmapped';
}) => (
  <MapFrame panel={panelOf(look)}>
    {look === 'ocean'
      ? () => (
          <AtPoint {...OCEAN}>
            <OceanGroup count={3} />
          </AtPoint>
        )
      : undefined}
  </MapFrame>
);
