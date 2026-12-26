'use client';

import { usePhone } from '@ks/app/components/foundation/usePhone';
import { PlacedAt } from '@ks/app/components/overlays/PlacedAt';
import {
  AtPoint,
  BoardGroups,
  MapFrame,
  noop,
} from '@ks/app/screens/map-frame';
import { OceanGroup } from '@ks/features/map/components/CountMarker';
import { Legend } from '@ks/features/map/components/Legend';
import {
  GROUP_SELECTOR,
  OceanList,
} from '@ks/features/map/components/OceanList';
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
  oceanSampleRows,
  panelTabs,
} from '@ks/lib/design/samples.mts';
import { EVENT_WINDOW_YEARS } from '@ks/lib/domain/pins/shown.mts';
import { LEGEND_ROWS } from '@ks/lib/ui/legend.mts';

/** The rows of the board `map-legend-no-place`: each row but "Approximate area". */
const ROWS = LEGEND_ROWS.filter(row => row !== 'area');

/** The panel of `map-legend-no-place`: the Pins group and the Legend, and no Boundaries group. */
const LegendPanel = () => (
  <Panel
    bodyId='map-panel-body'
    end={<Legend rows={ROWS} />}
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

/** A state of the map that a board draws. */
type Look =
  'legend' | 'list-long' | 'list' | 'map' | 'ocean' | 'person' | 'unmapped';

/** The rows of the list boards: 3 on a desktop and 5 on a phone for `list`, 12 for `list-long`. */
const listCount = (look: Look, phone: boolean) => {
  if (look === 'list-long') return 12;

  return phone ? 5 : 3;
};

/**
 * The ocean list of `ocean-list`, `ocean-list-long` and `ocean-list-phone`, with the group in its
 * Selected look. A desktop has the list on the right of the group, with each link. A phone fills the
 * expanded Map date sheet with the list, which has no "Give a place" (PIN-10, NFR-05).
 */
const listOf = (look: Look, phone: boolean) => {
  const rows = oceanSampleRows(listCount(look, phone)).map(row => ({
    ...row,
    onGive: phone ? undefined : noop,
    onName: noop,
  }));

  return { count: rows.length, rows };
};

/**
 * The Person panel of `person-panel-no-place` and of `person-panel-unmapped`. Maria has a Birth,
 * then a Baptism and a Death that take its Place. Anna has two Unmapped pins.
 */
const PersonLook = ({
  look,
}: {
  look: Extract<Look, 'person' | 'unmapped'>;
}) => (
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

const panelOf = (look: Look) => {
  if (look === 'legend') return <LegendPanel />;

  return look === 'person' || look === 'unmapped' ? (
    <PersonLook look={look} />
  ) : undefined;
};

/** Where the board `map-ocean-group` draws the group, in the pixels of the board. */
const OCEAN = { x: 720, y: 240 };

/** Where the board `ocean-list-phone` draws the group. */
const PHONE_OCEAN = { x: 140, y: 260 };

/**
 * The map frame of the boards `map-pin-inferred`, `map-legend-no-place`, `map-ocean-group`,
 * `person-panel-no-place` and `person-panel-unmapped`. The map svg of `map-pin-inferred` and
 * `map-ocean-group` draws its marks, and the design check masks it. The look of `map` is the frame,
 * and the look of `ocean` adds the group of 3 at its point. `person` and `unmapped` fill the panel
 * with a Person panel. Synthetic data throughout.
 */
export const MapNoPlaceScreen = ({ look }: { look: Look }) => {
  const phone = usePhone();
  const listed = look === 'list' || look === 'list-long';
  const { count, rows } = listOf(look, phone);

  return (
    <MapFrame
      details={
        listed && phone ? <OceanList form='inline' rows={rows} /> : undefined
      }
      panel={panelOf(look)}>
      {(onPhone: boolean) => {
        if (listed) {
          return (
            <>
              <AtPoint {...(onPhone ? PHONE_OCEAN : OCEAN)}>
                <OceanGroup count={count} onClick={noop} selected />
              </AtPoint>
              {!onPhone && (
                <PlacedAt
                  clear={GROUP_SELECTOR}
                  fit
                  gap='popup-gap'
                  side='right'
                  {...OCEAN}>
                  <OceanList rows={rows} />
                </PlacedAt>
              )}
            </>
          );
        }

        return look === 'ocean' ? (
          <AtPoint {...OCEAN}>
            <OceanGroup count={3} />
          </AtPoint>
        ) : undefined;
      }}
    </MapFrame>
  );
};
