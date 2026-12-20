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
import { LAYER_GROUPS, panelTabs } from '@ks/lib/design/samples.mts';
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

/** Where the board `map-ocean-group` draws the group, in the pixels of the board. */
const OCEAN = { x: 720, y: 240 };

/**
 * The map frame of the boards `map-pin-inferred`, `map-legend-no-place` and `map-ocean-group`. The
 * map svg of the first and the last board draws its marks, and the design check masks it. The look
 * of `map` is the frame, and the look of `ocean` adds the group of 3 at its point. Synthetic data
 * throughout.
 */
export const MapNoPlaceScreen = ({
  look,
}: {
  look: 'legend' | 'map' | 'ocean';
}) => (
  <MapFrame panel={look === 'legend' ? <LegendPanel /> : undefined}>
    {look === 'ocean'
      ? () => (
          <AtPoint {...OCEAN}>
            <OceanGroup count={3} />
          </AtPoint>
        )
      : undefined}
  </MapFrame>
);
