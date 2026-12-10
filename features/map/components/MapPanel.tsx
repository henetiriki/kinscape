import type { ReactNode } from 'react';

import { useState } from 'react';

import type { ChipOption, Tab } from '@ks/app/components/actions/types';
import type { EventType, PinFilters } from '@ks/lib/domain/pins/types.ts';

import {
  ClearFilters,
  FilterFields,
} from '@ks/features/map/components/FilterFields';
import { Panel } from '@ks/features/map/components/Panel';
import {
  activeFields,
  ALL_EVENTS,
  NO_FILTERS,
} from '@ks/lib/domain/pins/filters.mts';
import { EVENT_ORDER, eventLabel } from '@ks/lib/ui/EventGlyph';

const BODY_ID = 'layers-panel-body';

const EVENT_CHIPS: ChipOption[] = EVENT_ORDER.map(event => ({
  glyph: event,
  label: eventLabel(event),
  value: event,
}));

/** The name of the panel: it holds both tabs. */
export const PANEL_LABEL = 'Layers and filters';

type Props = {
  /** The body of the Layers tab: the groups. */
  layers: ReactNode;
  /** The end of the Layers tab. */
  legend: ReactNode;
  onChange: (value: PinFilters) => void;
  value: PinFilters;
};

/** The events with `toggled` flipped, in the order of `ALL_EVENTS`. */
const toggled = ({ events }: PinFilters, toggle: string): EventType[] =>
  ALL_EVENTS.filter(event =>
    event === toggle ? !events.includes(event) : events.includes(event)
  );

/**
 * The desktop panel: the tabs "Layers" and "Filters". It holds the selected tab, so it opens on
 * "Layers" each time it mounts. The badge of "Filters" counts the active fields.
 */
export const MapPanel = ({ layers, legend, onChange, value }: Props) => {
  const [selected, setSelected] = useState('layers');
  const tabs: Tab[] = [
    { controls: BODY_ID, label: 'Layers', value: 'layers' },
    {
      controls: BODY_ID,
      count: activeFields(value),
      label: 'Filters',
      value: 'filters',
    },
  ];

  return selected === 'layers' ? (
    <Panel
      bodyId={BODY_ID}
      end={legend}
      gap='m'
      label={PANEL_LABEL}
      onSelect={setSelected}
      selected={selected}
      tabs={tabs}>
      {layers}
    </Panel>
  ) : (
    <Panel
      bodyId={BODY_ID}
      end={<ClearFilters onClear={() => onChange(NO_FILTERS)} />}
      gap='l'
      label={PANEL_LABEL}
      onSelect={setSelected}
      selected={selected}
      tabs={tabs}>
      <FilterFields
        events={value.events}
        eventTypes={EVENT_CHIPS}
        onEventToggle={event => onChange({ events: toggled(value, event) })}
      />
    </Panel>
  );
};
