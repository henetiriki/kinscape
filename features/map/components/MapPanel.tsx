import type { ReactNode } from 'react';

import type { ChipOption, Tab } from '@ks/app/components/actions/types';
import type { FilterPeople } from '@ks/features/map/types';
import type {
  Branch,
  PinEventType,
  PinFilters,
} from '@ks/lib/domain/pins/types.ts';

import {
  ClearFilters,
  FilterFields,
} from '@ks/features/map/components/FilterFields';
import { Panel } from '@ks/features/map/components/Panel';
import { parsePersonId } from '@ks/lib/domain/ids/ids.mts';
import {
  activeFields,
  ALL_EVENTS,
  BRANCHES,
  NO_FILTERS,
  withBranch,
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
  /** Called with the tab that the user chose. */
  onSelect: (value: ReturnType<typeof panelTab>) => void;
  /** The Persons. Without it, the Filters tab has the Event type field only. */
  people?: FilterPeople;
  /** The selected tab. */
  selected: ReturnType<typeof panelTab>;
  value: PinFilters;
};

/** The events with `toggled` flipped, in the order of `ALL_EVENTS`. */
const toggled = ({ events }: PinFilters, toggle: string): PinEventType[] =>
  ALL_EVENTS.filter(event =>
    event === toggle ? !events.includes(event) : events.includes(event)
  );

/** The label of each direction in the Branch field, and of its second field (M3.3.1 D3). */
const BRANCH_TEXT: Record<Branch, { choice: string; label: string }> = {
  ancestors: { choice: 'Ancestors of…', label: 'Ancestors of' },
  descendants: { choice: 'Descendants of…', label: 'Descendants of' },
};

const BRANCH_CHOICES = [
  { label: 'Everyone', value: '' },
  ...BRANCHES.map(value => ({ label: BRANCH_TEXT[value].choice, value })),
];

/** The direction that `text` names, or `''` for "Everyone" and for text that is no direction. */
const directionOf = (text: string): '' | Branch =>
  BRANCHES.find(branch => branch === text) ?? '';

/**
 * The second field of Branch: it shows when Branch has a direction. "Choose a person" has the empty
 * value, which is no Person id.
 */
const branchPersonProps = (
  value: PinFilters,
  { branchChoices }: FilterPeople,
  onChange: (value: PinFilters) => void
) =>
  value.branch === ''
    ? {}
    : {
        branchPeople: branchChoices,
        branchPerson: value.branchPerson,
        branchPersonLabel: BRANCH_TEXT[value.branch].label,
        onBranchPersonChange: (text: string) =>
          onChange({ ...value, branchPerson: parsePersonId(text) ?? '' }),
      };

/** The fields of the Filters tab. Person, Surname and Branch show only with `people`. */
const Fields = ({
  onChange,
  people,
  value,
}: Pick<Props, 'onChange' | 'people' | 'value'>) => {
  const events = {
    events: value.events,
    eventTypes: EVENT_CHIPS,
    onEventToggle: (event: string) =>
      onChange({ ...value, events: toggled(value, event) }),
  };

  return people ? (
    <FilterFields
      {...events}
      {...branchPersonProps(value, people, onChange)}
      branch={value.branch}
      branchDisabled={people.branchDisabled}
      branches={BRANCH_CHOICES}
      onBranchChange={text => onChange(withBranch(value, directionOf(text)))}
      // "Anyone" has the empty value, which is no Person id.
      onPersonChange={text =>
        onChange({ ...value, person: parsePersonId(text) ?? '' })
      }
      onSurnamesChange={surnames => onChange({ ...value, surnames })}
      people={people.choices}
      person={value.person}
      personDisabled={people.disabled}
      surnameHelper={people.helper}
      surnames={value.surnames}
      surnamesDisabled={people.disabled}
    />
  ) : (
    <FilterFields {...events} />
  );
};

const PANEL_TABS = [
  { label: 'Layers', value: 'layers' },
  { label: 'Filters', value: 'filters' },
] as const;

/**
 * The tab that `value` names. `Tabs` selects with a plain string, which is a value of `panelTabs`.
 * `ReturnType<typeof panelTab>` is the type of a tab.
 */
export const panelTab = (value: string) =>
  PANEL_TABS.find(tab => tab.value === value)!.value;

/** The tabs "Layers" and "Filters", which control `bodyId`. The badge of "Filters" counts the active fields. */
export const panelTabs = (value: PinFilters, bodyId: string): Tab[] =>
  PANEL_TABS.map(tab => ({
    ...tab,
    controls: bodyId,
    ...(tab.value === 'filters' && { count: activeFields(value) }),
  }));

const ClearAll = ({ onChange }: Pick<Props, 'onChange'>) => (
  <ClearFilters onClear={() => onChange(NO_FILTERS)} />
);

/** The fields of the Filters tab, then "Clear filters". The desktop panel puts "Clear filters" at the end of its body. */
export const FiltersBody = ({
  onChange,
  people,
  value,
}: Pick<Props, 'onChange' | 'people' | 'value'>) => (
  <>
    <Fields onChange={onChange} people={people} value={value} />
    <ClearAll onChange={onChange} />
  </>
);

/**
 * The desktop panel: the tabs "Layers" and "Filters". The caller holds the selected tab, so the
 * panel opens on the same tab each time it mounts. The badge of "Filters" counts the active fields.
 */
export const MapPanel = ({
  layers,
  legend,
  onChange,
  onSelect,
  people,
  selected,
  value,
}: Props) => {
  const select = (tab: string) => onSelect(panelTab(tab));
  const tabs = panelTabs(value, BODY_ID);

  return selected === 'layers' ? (
    <Panel
      bodyId={BODY_ID}
      end={legend}
      gap='m'
      label={PANEL_LABEL}
      onSelect={select}
      selected={selected}
      tabs={tabs}>
      {layers}
    </Panel>
  ) : (
    <Panel
      bodyId={BODY_ID}
      end={<ClearAll onChange={onChange} />}
      gap='l'
      label={PANEL_LABEL}
      onSelect={select}
      selected={selected}
      tabs={tabs}>
      <Fields onChange={onChange} people={people} value={value} />
    </Panel>
  );
};
