'use client';

import { MapFrame, noop } from '@ks/app/screens/map-frame';
import { EventWindowField } from '@ks/features/map/components/EventWindowField';
import { LayerGroup } from '@ks/features/map/components/LayerGroup';
import { Legend } from '@ks/features/map/components/Legend';
import { Panel } from '@ks/features/map/components/Panel';
import { panelTabs, PINS_GROUP } from '@ks/lib/design/samples.mts';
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
    tabs={panelTabs('map-panel-body')}>
    <LayerGroup
      end={<EventWindowField onChange={noop} value={5} />}
      heading={PINS_GROUP.heading}
      rows={PINS_GROUP.rows.map(row => ({ ...row, onChange: noop }))}
    />
  </Panel>
);

/**
 * The map frame of the boards `map-pin-inferred` and `map-legend-no-place`. The map svg of the
 * first board draws the ring; the design check masks it, so the first look is the frame alone.
 * Synthetic data throughout.
 */
export const MapNoPlaceScreen = ({ look }: { look: 'legend' | 'map' }) => (
  <MapFrame panel={look === 'legend' ? <LegendPanel /> : undefined} />
);
