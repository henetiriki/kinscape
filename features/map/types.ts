import type {
  ExpressionSpecification,
  LayerSpecification,
  SourceSpecification,
} from 'maplibre-gl';
import type { ComponentProps, ReactNode } from 'react';

import type {
  PolityAt,
  ResultGroup,
  ResultRow,
} from '@ks/app/components/overlays/types';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { Hatch } from '@ks/lib/domain/map/types';
import type {
  ListedPin,
  PersonPins,
  UnmappedPin,
} from '@ks/lib/domain/pins/types';
import type { EventType } from '@ks/lib/ui/types';

/**
 * The click popup of a click on empty map: floating at the `place` of `position` (longitude,
 * latitude). `chain` is the rows of the Polities at the point on the Map date.
 */
export type ClickProp = {
  popup: (place: { x: number; y: number }, chain: ReactNode) => ReactNode;
  position: [number, number];
};

/** A Pin of a fan: its id, its Event type and the reading of its date, such as "From 1890 to 1905". */
export type FanPin = { event: EventType; id: string; reading: string };

/**
 * What the Person, Surname and Branch fields need of the Persons. `choices` starts with "Anyone".
 * `branchChoices` starts with "Choose a person". `disabled` is true while the Persons load and
 * after a failed load. `branchDisabled` is also true while the parent links load or after they
 * failed. `helper` is the line under Surname.
 */
export type FilterPeople = {
  branchChoices: { label: string; value: string }[];
  branchDisabled: boolean;
  choices: { label: string; value: string }[];
  disabled: boolean;
  helper: string;
};

/** The image data MapLibre takes for `addImage`. */
export type IconImage = {
  data: Uint8ClampedArray;
  height: number;
  width: number;
};

/** A set of drawing layers the map shows, hides and filters together. */
export type Layer = {
  /** The help text under the layer's row in the Layers panel; a function gives it for the Map date. */
  description: ((day: Day) => string) | string;
  /**
   * The filter for each drawing layer id on `day`. `open` is the id of the Pin whose popup is open.
   * `zoom` is the map zoom, which sets the groups of Pins; none before the map has a zoom.
   */
  filters: (
    day: Day,
    open?: string,
    zoom?: number
  ) => Record<string, ExpressionSpecification>;
  /** The group of the Layers panel that holds the layer's row. */
  group: LayerGroupId;
  /**
   * The icons the layer's symbols use: an image id mapped to a 24 × 24 path. The map draws each
   * as an SDF image when the style asks for it.
   */
  icons?: Record<string, string>;
  id: LayerId;
  /** The name on the layer's row in the Layers panel. */
  label: string;
  layers: DrawingLayer[];
  /**
   * The HTML markers the layer places on the map on `day`, such as the count marker of a shared
   * Place. `open` is the id of the open Pin; `onOpen` opens a Pin, as a click on a feature does.
   * `zoom` is the map zoom. `onZoom` zooms the map in on a group (EXP-08).
   */
  markers?: (
    day: Day,
    open: string | undefined,
    onOpen: (id: string) => void,
    zoom: number,
    onZoom: ZoomTo
  ) => MapMarker[];
  /** The id of the layer whose row also hides this layer: it draws only while both rows are checked. */
  parent?: LayerId;
  /**
   * The fill patterns the layer's fills use: an image id mapped to its stripes. The map draws each
   * as a plain image at the device pixel ratio when the style asks for it, so it has no `sdf`.
   */
  patterns?: Record<string, Hatch>;
  /** The ids of the drawing layers a click can pick. The `id` property of the picked feature is what a click reports. */
  select?: string[];
  sources: Record<string, SourceSpecification>;
  /** The row starts unchecked. Each other row starts checked. */
  startsOff?: true;
};

/** A group of the Layers panel: the id of a `PANEL_GROUPS` entry. */
export type LayerGroupId = 'boundaries' | 'pins';

/** A layer's key: in the `visible` record and as the React key of its panel row. */
// eslint-disable-next-line sonarjs/redundant-type-aliases -- the design bundle's types export this name
export type LayerId = string;

/**
 * The first load of the map: `done` of `total` files have loaded, then `'ready'` once, on the first
 * idle frame after each file is done, when the boundaries and their names show.
 */
export type LoadState = 'ready' | { done: number; total: number };

/** What `MapShell` calls to drive the map from the zoom card. */
export type MapHandle = {
  /**
   * Eases the map to `position` (longitude, latitude) at `zoom`, or at the closest zoom, with no
   * animation under reduced motion. `onEnd` runs when the move ends.
   */
  centreOn: (
    position: [number, number],
    onEnd?: () => void,
    zoom?: number
  ) => void;
  fit: () => void;
  /** Loads the file of the GeoJSON source `id` again, such as after a failed load. */
  reload: (id: string) => void;
  zoomIn: () => void;
  zoomOut: () => void;
};

/**
 * One Unmapped pin of the ocean list. `loading` draws a loading bar in place of `name`; with neither,
 * the row has no name. `onName` opens the Person. `onGive` is "Give a place"; a phone row has none.
 */
export type OceanRow = {
  event: EventType;
  id: string;
  loading?: boolean;
  name?: string;
  onGive?: () => void;
  onName?: () => void;
  reading: string;
  recorded: string;
};

/** The Pin whose popup is open: its id and its position, as longitude and latitude. */
export type OpenPin = { id: string; position: [number, number] };

/** The map padding in px: the gap between each edge of the map and the free map area. */
export type Padding = {
  bottom: number;
  left: number;
  right: number;
  top: number;
};

/**
 * What the shell gives the `panel` of a desktop: the Map date and the Polity on it (M3.3.12 D10),
 * and `showPoint`, which centres the map on a point (longitude, latitude). It keeps the Map date
 * and the layers.
 */
export type PanelMap = Pick<SearchMap, 'mapDay' | 'polity'> & {
  showPoint: (position: [number, number]) => void;
};

/**
 * What the Person panel shows (EXP-05). `name` is the Person's name if the caller has it before
 * the Pins load. `onRetry` runs the load again.
 */
export type PersonPanelView =
  | { name?: string; onRetry: () => void; state: 'failed' }
  | { name?: string; state: 'loading' }
  | { pins: PersonPins; state: 'loaded' }
  | { state: 'unknown' };

/** The `pins` layer and its `single` filter, which the halos layer shares. */
export type PinsLayer = { single: Single } & Layer;

/** A row of the Person panel: a Pin with a Place, own or inferred, or an Unmapped pin (PIN-10). */
export type RowPin = ListedPin | UnmappedPin;

/**
 * The search of the map, which the caller owns: the bar on a desktop, the Account pill on a phone.
 * `results` and `onPick` get the `SearchMap`. `onPick` gives a `SearchPick`. `onMapDay` runs after
 * each change of the Map date.
 */
export type Search = {
  disabled: boolean;
  empty: string;
  onChange: (text: string) => void;
  onMapDay: (day: Day) => void;
  onPick: (row: ResultRow, map: SearchMap) => SearchPick;
  results: (map: SearchMap) => ResultGroup[];
  value: string;
};

/** The props of the field and its list, on each form of the search bar. */
export type SearchFieldProps = SearchInput & SearchList;

/** The list of the search bar: all of its props, or none. */
export type SearchList =
  | {
      /** Starts the list open, as a card shows it. */
      defaultOpen?: boolean;
      empty: string;
      onPick: (row: ResultRow) => void;
      results: ResultGroup[];
    }
  | {
      defaultOpen?: undefined;
      empty?: undefined;
      onPick?: undefined;
      results?: undefined;
    };

/**
 * What the shell tells the search about the map:
 *
 * - `lastDay`: the last day of the slider.
 * - `mapDay`: the Map date.
 * - `polity`: the name of the Polity at a point on the Map date.
 * - `setMapDay`: sets the Map date.
 */
export type SearchMap = {
  lastDay: Day;
  mapDay: Day;
  polity: PolityAt;
  setMapDay: (day: Day) => void;
};

/**
 * The move that a pick in the search asks of the map: the Map date, the point to centre on and what
 * runs when the move ends, for example, a step that opens the popup. Each part is optional: no `day`
 * leaves the Map date, and no `position` leaves the camera. No `zoom` gives the closest zoom.
 */
export type SearchMove = {
  day?: Day;
  onEnd?: () => void;
  position?: [number, number];
  zoom?: number;
};

/**
 * What a pick gives the shell: whether the pick shows a search message, and the move that the map
 * makes. With no `move`, the map stays.
 */
export type SearchPick = {
  message: boolean;
  move?: SearchMove;
};

/**
 * What `MapShell` gives a panel that follows the map (EXP-05): a `PanelMap` and the means to move
 * it. `moveTo` makes the move of a search pick. `afterClose` wraps the close of the panel, so the
 * focus goes to the selected tab once the tabs come back (M3.4.6 D7).
 */
export type ShellMap = {
  afterClose: (close: () => void) => () => void;
  /** Folds the Map date sheet of a phone, so a toast sits above it. */
  foldSheet: () => void;
  lastDay: Day;
  moveTo: (move: SearchMove) => void;
} & PanelMap;

/**
 * The filter that keeps the features of single Places on `day` at `zoom`: a Pin in a group has no
 * symbol, ring or dashed ring (EXP-08). Before the map has a zoom, no Place is single.
 */
export type Single = (
  day: Day,
  zoom: number | undefined
) => ExpressionSpecification;

/** Whether the map zoom is at its minimum or maximum. */
export type ZoomLimits = { atMax: boolean; atMin: boolean };

/**
 * Eases the map to `position` (longitude, latitude) at `zoom`, with no animation under reduced
 * motion. `keyboard` is true for a press by keyboard: the focus then goes to the map (EXP-08 D8).
 */
export type ZoomTo = (
  position: [number, number],
  zoom: number,
  keyboard: boolean
) => void;

/** A MapLibre layer that can name the basemap layer it draws in front of. */
type DrawingLayer = {
  /**
   * The id of the layer that this one goes before. If `before` is a list, `buildStyle` uses the
   * first listed id that the stack holds. If the stack holds no listed id, the layer goes to the end
   * of the stack.
   */
  before?: string | string[];
  /** The id of the row whose check hides this drawing layer: it draws only while that row is unchecked. */
  hiddenBy?: LayerId;
} & LayerSpecification;

/** An HTML marker at a map point: a key that stays the same from day to day, the point as longitude and latitude, and what it draws. */
type MapMarker = {
  key: string;
  node: ReactNode;
  position: [number, number];
};

/** The props of the field of the search bar: those of an `input`, less the ones that the bar sets. */
type SearchInput = Omit<
  ComponentProps<'input'>,
  // `results` is the Safari attribute of a search input; here it is the groups of the list.
  | 'aria-label'
  | 'className'
  | 'form'
  | 'id'
  | 'onKeyDown'
  | 'results'
  | 'size'
  | 'type'
>;
