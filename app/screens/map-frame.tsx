'use client';

import type { ReactNode } from 'react';

import type { SearchFieldProps } from '@ks/features/map/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PinFilters } from '@ks/lib/domain/pins/types.ts';

import { usePhone } from '@ks/app/components/foundation/usePhone';
import { MapLayout } from '@ks/app/components/layout/MapLayout';
import { SAMPLE_ACCOUNT } from '@ks/app/screens/account';
import { map } from '@ks/design/tokens.generated.ts';
import { AccountMenu, accountSlots, LayersButton } from '@ks/features/map';
import { DateDock } from '@ks/features/map/components/DateDock';
import { EventWindowField } from '@ks/features/map/components/EventWindowField';
import { LayerGroup } from '@ks/features/map/components/LayerGroup';
import { Legend } from '@ks/features/map/components/Legend';
import { panelTabs as filterTabs } from '@ks/features/map/components/MapPanel';
import { MapToast, PhoneCredits } from '@ks/features/map/components/MapShell';
import { Panel } from '@ks/features/map/components/Panel';
import { SearchBar } from '@ks/features/map/components/SearchBar';
import { ZoomControls } from '@ks/features/map/components/ZoomControls';
import {
  CONTESTED_COUNT,
  CONTESTED_DAYS,
  EPOCHS,
  LAYER_GROUPS,
  MAP_DATE,
  panelTabs,
  PINS_GROUP,
  TODAY,
} from '@ks/lib/design/samples.mts';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { LEGEND_ROWS } from '@ks/lib/ui/legend.mts';

/** The handler of a board: the boards have no handlers to run. */
export const noop = () => {};

/** Example Farm, in the pixels of the boards of each form. */
export const FARM = { desktop: { x: 940, y: 400 }, phone: { x: 264, y: 310 } };

/** A part of the map drawn with its centre at a point of the board, such as a marker at Example Farm. */
export const AtPoint = ({
  children,
  x,
  y,
}: {
  children: ReactNode;
  x: number;
  y: number;
}) => (
  <div
    data-testid='placed-at'
    style={{
      left: x,
      position: 'absolute',
      top: y,
      transform: 'translate(-50%, -50%)',
    }}>
    {children}
  </div>
);

const Dock = ({
  contestedCount,
  credits,
  day,
  details,
  phone,
}: {
  contestedCount: number;
  credits?: ReactNode;
  day: Day;
  details?: ReactNode;
  phone: boolean;
}) => (
  <>
    {credits !== undefined && <PhoneCredits>{credits}</PhoneCredits>}
    <DateDock
      contestedCount={phone ? undefined : contestedCount}
      contestedDays={CONTESTED_DAYS}
      day={day}
      details={phone ? details : undefined}
      epochs={phone ? undefined : EPOCHS}
      lastDay={TODAY}
      onChange={noop}
      onPlay={noop}
      sheet={
        phone
          ? { expanded: details !== undefined, onExpandedChange: noop }
          : undefined
      }
    />
  </>
);

/** The sea colour, on its own layer as the map canvas is. */
const Sea = () => (
  <div
    aria-hidden
    style={{
      background: map.sea,
      inset: 0,
      position: 'absolute',
      willChange: 'transform',
    }}
  />
);

/** The sample layer groups of the `Map` boards, with the Event window field at the end of Pins. */
export const BoardGroups = ({
  groups = LAYER_GROUPS,
}: {
  groups?: typeof LAYER_GROUPS;
}) =>
  groups.map(group => (
    <LayerGroup
      end={
        group.heading === PINS_GROUP.heading ? (
          <EventWindowField onChange={noop} value={5} />
        ) : undefined
      }
      heading={group.heading}
      key={group.heading}
      rows={group.rows.map(row => ({ ...row, onChange: noop }))}
    />
  ));

/** The rows of the areas boards: the areas are on, and the date shows 3 Pins. */
export const AREAS_GROUPS = [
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

/** The rows of the districts boards: "Polities", "Districts" and "African polities", all on, and no Basemap group. */
export const DISTRICTS_GROUPS = [
  {
    heading: 'Boundaries',
    rows: [
      LAYER_GROUPS[0].rows[0],
      { ...LAYER_GROUPS[0].rows[1], checked: true },
      AREAS_GROUPS[0].rows[1],
    ],
  },
  PINS_GROUP,
];

/** Two active filters, so the badge of "Filters" shows 2. */
export const AREAS_FILTERS: PinFilters = {
  ...NO_FILTERS,
  branch: 'descendants',
  branchPerson:
    '01900000-0000-7000-9000-0000000000b1' as PinFilters['branchPerson'],
  surnames: ['Rossouw'],
};

/** The full legend of the areas boards. */
export const AREAS_LEGEND = <Legend rows={LEGEND_ROWS} />;

const AREAS_BODY_ID = 'map-panel-body';

/** The panel of the areas boards: the area groups (or `groups`), the full legend and the count of `filters` (two by default). */
export const AreasPanel = ({
  filters = AREAS_FILTERS,
  groups = AREAS_GROUPS,
}: {
  filters?: PinFilters;
  groups?: typeof LAYER_GROUPS;
}) => (
  <Panel
    bodyId={AREAS_BODY_ID}
    end={AREAS_LEGEND}
    gap='m'
    label='Layers and filters'
    onSelect={noop}
    selected='layers'
    tabs={filterTabs(filters, AREAS_BODY_ID)}>
    <BoardGroups groups={groups} />
  </Panel>
);

const BoardPanel = () => (
  <Panel
    bodyId='map-panel-body'
    end={<Legend />}
    gap='m'
    label='Layers and filters'
    onSelect={noop}
    selected='layers'
    tabs={panelTabs('map-panel-body')}>
    <BoardGroups />
  </Panel>
);

/** The Account menu of the sample Account, with the phone search pill when `search` is given. */
const BoardMenu = ({
  phone,
  search,
}: {
  phone: boolean;
  search?: SearchFieldProps;
}) => (
  <AccountMenu
    {...SAMPLE_ACCOUNT}
    onOpenSources={noop}
    onSignOut={() => Promise.resolve()}
    phone={phone}
    search={search}
  />
);

/**
 * The map screen's frame over the sea colour that stands in for the map, as the Pin boards draw it.
 * `children` sits on the map; on a phone, `details` fills the expanded Map date sheet. On a desktop,
 * `action` fills the action slot and `panel` takes the place of the tabbed panel. `credits` sits where
 * `MapShell` puts the credits line: above the sheet on a phone, in the `credits` slot on a desktop.
 * `day` is the Map date; the default is the `MAP_DATE` of the Map boards. `contestedCount` is the
 * count that a desktop dock names. `toast` sits where the `toast` slot of `MapShell` puts it; a phone
 * passes `placed` to the `Toast`. Synthetic data throughout.
 */
export const MapFrame = ({
  action,
  children,
  contestedCount = CONTESTED_COUNT,
  credits,
  day = MAP_DATE,
  details,
  panel,
  search,
  toast,
}: {
  action?: ReactNode;
  children?: (phone: boolean) => ReactNode;
  contestedCount?: number;
  credits?: (phone: boolean) => ReactNode;
  day?: Day;
  details?: ReactNode;
  panel?: ReactNode;
  /** The field and the list of the phone search pill. The phone pill and the desktop bar both take it. */
  search?: SearchFieldProps;
  toast?: (phone: boolean) => ReactNode;
}) => {
  const phone = usePhone();
  const menu = <BoardMenu phone={phone} search={search} />;
  const dock = (
    <Dock
      contestedCount={contestedCount}
      credits={phone ? credits?.(true) : undefined}
      day={day}
      details={details}
      phone={phone}
    />
  );

  return (
    <div style={{ height: '100%', position: 'relative' }}>
      <Sea />
      {phone ? (
        <MapLayout
          {...accountSlots(phone, menu)}
          dock={dock}
          layers={<LayersButton />}>
          {children?.(phone)}
        </MapLayout>
      ) : (
        <MapLayout
          {...accountSlots(phone, menu)}
          action={action}
          credits={credits?.(false)}
          dock={dock}
          panel={panel ?? <BoardPanel />}
          search={<SearchBar form='bar' {...search} />}
          zoom={<ZoomControls />}>
          {children?.(phone)}
        </MapLayout>
      )}
      {toast && <MapToast>{toast(phone)}</MapToast>}
    </div>
  );
};
