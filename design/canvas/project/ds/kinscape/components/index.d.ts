import type { ComponentProps, ComponentPropsWithoutRef, ComponentType, ElementType, KeyboardEvent, ReactNode, Ref } from 'react';
import type { ExpressionSpecification, LayerSpecification, SourceSpecification } from 'maplibre-gl';
import type { z } from 'zod';
import { z } from 'zod';

export type ChipOption = {
    /** The Event type this chip filters on; its glyph leads the label. */
    glyph?: EventType;
    label: string;
    value: string;
};
/** The dates of a Person, as the page sends them. An empty text is an unknown date. */
export type PersonDates = {
    /** Short text of the birth date, such as "bef. 1840". */
    born: string;
    /** Full reading of the birth date, such as "Before 1840". */
    bornReading: string;
    /** Marked deceased. */
    deceased?: boolean;
    died: string;
    diedReading: string;
};
export type Segment = {
    label: string;
    state?: ControlState;
    value: string;
};
/** The marriage and divorce dates of a spouse link, in the same two forms. */
export type SpouseDates = {
    divorced?: string;
    divorcedReading?: string;
    married?: string;
    marriedReading?: string;
};
export type Tab = {
    /** The id of the tabpanel this tab shows; the panel belongs to the screen. */
    controls?: string;
    /** How many choices are active in the panel; shown as a badge when above 0. */
    count?: number;
    label: string;
    state?: ControlState;
    value: string;
};

/** The type roles that are no heading. */
declare const OTHERS: readonly ["body", "chip", "chipOff", "control", "controlSmall", "credits", "label", "link", "linkSmall", "mono", "monoCaption", "monoTitle", "overline", "small", "title"];

/** A state that a component card shows without the pointer or keyboard; the real states come from the browser. */
export type ControlState = 'active' | 'focus' | 'hover';
export type FilledIconName = keyof typeof MARKS;
export type Heading = 'display' | 'h1' | 'h2' | 'h3';
export type IconName = keyof typeof PATHS;
/** An icon step: `size.icon-s`, `-m` and `-l`, the line heights of 16, 20 and 24px at a 16px root. */
export type IconSize = 'l' | 'm' | 's';
/** What a kit link renders: a plain anchor, or a component that takes the anchor props. */
export type LinkComponent = 'a' | ComponentType<{
    href: string;
} & ComponentPropsWithoutRef<'a'>>;
export type Other = (typeof OTHERS)[number];
export type SurfaceLevel = 'floating' | 'modal' | 'raised' | 'sheet';
export type Tone = 'error' | 'info' | 'warning';
/** A Wordmark step: `size.wordmark-s`, `-m` and `-l`. */
export type WordmarkSize = 'l' | 'm' | 's';

/** The `column` values of `ColumnLayout`, in the order of its card. */
declare const COLUMNS: readonly ["list", "detail", "form", "notice", "phone-notice"];

export type Column = (typeof COLUMNS)[number];

/** One level of the Jurisdiction chain; `detail` says what the name was before. */
export type ChainLevel = {
    detail?: string;
    level: string;
    name: string;
};
/** A point on the map in decimal degrees. */
export type ClickPoint = {
    latitude: number;
    longitude: number;
};
export type MenuEntry = {
    detail?: string;
    /** Stays in the arrow-key order but does nothing. */
    disabled?: boolean;
    icon: IconName;
    id: string;
    label: string;
};
/** The Place line of the Pin popup. M3.3.14 formats `span`, such as "1820–2021", "from 1820" or "c. 1820". */
export type PinPlace = {
    name?: string;
    /** With a name, the name is a link. With no name, "Name this place" is the link. No `onOpen` leaves plain text or no line. */
    onOpen?: () => void;
    span?: string;
};
/** The states of the Pin popup: the details loaded, loading or failed. */
export type PinPopupState = 'failed' | 'loaded' | 'loading';
/** The name of the Polity at a point, or `undefined` while the data loads, after a failed load or with no Polity. */
export type PolityAt = (point: ClickPoint) => string | undefined;
export type PopupPin = {
    date: string;
    event: EventType;
    /** The pin's record; a pin without one is plain text. */
    href?: string;
    id: string;
    people: string;
    title: string;
};
/** A group of search results: an optional heading, its rows and an optional "more" line. */
export type ResultGroup = {
    /** With no heading, the group draws none, and the list names it. */
    heading?: string;
    id: string;
    /** The line after the last row, such as "3 more: type more letters". */
    more?: string;
    rows: ResultRow[];
};
/** One row of a search results list: a Person row or a Place row. `id` is unique in the list. */
export type ResultRow = {
    id: string;
} & ({
    kind: 'person';
    props: RowProps<typeof PickerRow>;
} | {
    kind: 'place';
    props: RowProps<typeof PlaceRow>;
});
/** The props of a row, less the ones that the list sets. */
type RowProps<Row extends ElementType> = Omit<ComponentProps<Row>, 'onClick' | 'state' | 'tabIndex'>;

/**
 * The click popup of a click on empty map: floating at the `place` of `position` (longitude,
 * latitude). `chain` is the rows of the Polities at the point on the Map date.
 */
export type ClickProp = {
    popup: (place: {
        x: number;
        y: number;
    }, chain: ReactNode) => ReactNode;
    position: [number, number];
};
/** A Pin of a fan: its id, its Event type and the reading of its date, such as "From 1890 to 1905". */
export type FanPin = {
    event: EventType;
    id: string;
    reading: string;
};
/**
 * What the Person, Surname and Branch fields need of the Persons. `choices` starts with "Anyone".
 * `branchChoices` starts with "Choose a person". `disabled` is true while the Persons load and
 * after a failed load. `branchDisabled` is also true while the parent links load or after they
 * failed. `helper` is the line under Surname.
 */
export type FilterPeople = {
    branchChoices: {
        label: string;
        value: string;
    }[];
    branchDisabled: boolean;
    choices: {
        label: string;
        value: string;
    }[];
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
    filters: (day: Day, open?: string, zoom?: number) => Record<string, ExpressionSpecification>;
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
    markers?: (day: Day, open: string | undefined, onOpen: (id: string) => void, zoom: number, onZoom: ZoomTo) => MapMarker[];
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
export type LayerId = string;
/**
 * The first load of the map: `done` of `total` files have loaded, then `'ready'` once, on the first
 * idle frame after each file is done, when the boundaries and their names show.
 */
export type LoadState = 'ready' | {
    done: number;
    total: number;
};
/** What `MapShell` calls to drive the map from the zoom card. */
export type MapHandle = {
    /**
     * Eases the map to `position` (longitude, latitude) at `zoom`, or at the closest zoom, with no
     * animation under reduced motion. `onEnd` runs when the move ends.
     */
    centreOn: (position: [number, number], onEnd?: () => void, zoom?: number) => void;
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
export type OpenPin = {
    id: string;
    position: [number, number];
};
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
export type PersonPanelView = {
    name?: string;
    onRetry: () => void;
    state: 'failed';
} | {
    name?: string;
    state: 'loading';
} | {
    pins: PersonPins;
    state: 'loaded';
} | {
    state: 'unknown';
};
/** The `pins` layer and its `single` filter, which the halos layer shares. */
export type PinsLayer = {
    single: Single;
} & Layer;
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
export type SearchList = {
    /** Starts the list open, as a card shows it. */
    defaultOpen?: boolean;
    empty: string;
    onPick: (row: ResultRow) => void;
    results: ResultGroup[];
} | {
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
export type Single = (day: Day, zoom: number | undefined) => ExpressionSpecification;
/** Whether the map zoom is at its minimum or maximum. */
export type ZoomLimits = {
    atMax: boolean;
    atMin: boolean;
};
/**
 * Eases the map to `position` (longitude, latitude) at `zoom`, with no animation under reduced
 * motion. `keyboard` is true for a press by keyboard: the focus then goes to the map (EXP-08 D8).
 */
export type ZoomTo = (position: [number, number], zoom: number, keyboard: boolean) => void;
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
type SearchInput = Omit<ComponentProps<'input'>, 'aria-label' | 'className' | 'form' | 'id' | 'onKeyDown' | 'results' | 'size' | 'type'>;

/** What `politiesAt` and `politiesOver` read. `BoundaryData` fits it with no change. */
export type PolityLookup = {
    boundaries: ({
        contested?: BoundaryData['boundaries'][number]['contested'];
    } & Pick<BoundaryData['boundaries'][number], 'geometry' | 'polity' | 'validFrom' | 'validTo'>)[];
    names: Pick<Name, 'name' | 'polity' | 'validFrom' | 'validTo'>[];
    parents: BoundaryData['parents'];
    types: BoundaryData['types'];
};
/** The days that a list of rows holds. A joined part holds the rows of its first day. `parents` are the parents of its rows on its first day. */
export type PolityPart = {
    parents: PolityRow[];
    rows: PolityRow[];
} & Validity;
/**
 * A Polity that holds a point, its name on the day and its data type on the day, such as `province`.
 * `contested` is true if the held version is a claim of a contested area.
 */
export type PolityRow = {
    contested?: true;
    type?: Type;
} & Pick<Name, 'name' | 'polity'>;
type Name = BoundaryData['names'][number];
type Type = BoundaryData['types'][number]['type'];

/** What a first or last day stands for (BND-01). */
declare const kind: z.ZodEnum<{
    inferred: "inferred";
    event: "event";
    unknown: "unknown";
    record: "record";
}>;
declare const boundaryFeature: z.ZodObject<{
    geometry: z.ZodObject<{
        coordinates: z.ZodCustom<number[][][][], number[][][][]>;
        type: z.ZodLiteral<"MultiPolygon">;
    }, z.core.$strip>;
    properties: z.ZodObject<{
        cites: z.ZodArray<z.ZodString>;
        confidence: z.ZodEnum<{
            high: "high";
            low: "low";
        }>;
        contested: z.ZodBoolean;
        endKind: z.ZodNullable<z.ZodEnum<{
            inferred: "inferred";
            event: "event";
            unknown: "unknown";
            record: "record";
        }>>;
        level: z.ZodEnum<{
            area: "area";
            district: "district";
            polity: "polity";
        }>;
        polity: z.ZodString;
        source: z.ZodString;
        startKind: z.ZodEnum<{
            inferred: "inferred";
            event: "event";
            unknown: "unknown";
            record: "record";
        }>;
        validFrom: z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>;
        validTo: z.ZodNullable<z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>>;
    }, z.core.$strip>;
    type: z.ZodLiteral<"Feature">;
}, z.core.$strip>;
declare const polityRow: z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>;
declare const nameRow: z.ZodObject<{
    name: z.ZodString;
    polity: z.ZodString;
    validFrom: z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>;
    validTo: z.ZodNullable<z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>>;
}, z.core.$strip>;
declare const typeRow: z.ZodObject<{
    polity: z.ZodString;
    type: z.ZodEnum<{
        area: "area";
        district: "district";
        province: "province";
        country: "country";
        colony: "colony";
        republic: "republic";
        protectorate: "protectorate";
        homeland: "homeland";
    }>;
    validFrom: z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>;
    validTo: z.ZodNullable<z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>>;
}, z.core.$strip>;
declare const parentRow: z.ZodObject<{
    child: z.ZodString;
    parent: z.ZodString;
    validFrom: z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>;
    validTo: z.ZodNullable<z.ZodPipe<z.ZodNumber, z.ZodTransform<import("./types.ts").Day, number>>>;
}, z.core.$strip>;
declare const sourceRow: z.ZodObject<{
    attribution: z.ZodString;
    author: z.ZodString;
    dateChecked: z.ZodString;
    id: z.ZodString;
    layer: z.ZodString;
    licence: z.ZodString;
    licenceLink: z.ZodString;
    processing: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
}, z.core.$strip>;

export type BoundaryData = {
    boundaries: BoundaryVersion[];
    names: PolityName[];
    parents: PolityParent[];
    polities: Polity[];
    sources: Source[];
    types: PolityType[];
};
export type BoundaryVersion = {
    file: string;
} & Pick<z.output<typeof boundaryFeature>, 'geometry'> & z.output<typeof boundaryFeature>['properties'];
/** West, south, east and north of a shape. */
export type Box = [west: number, south: number, east: number, north: number];
export type Coordinates = BoundaryVersion['geometry']['coordinates'];
/** UTC days since 1652-01-01, made only by `toDay`, `asDay` and `dayOf`. */
export type Day = {
    brand: 'Day';
} & number;
/** What the first or the last day of a Boundary version stands for. */
export type Kind = z.output<typeof kind>;
/** `processing` is what was done to the data, such as clipping and simplifying. */
export type Source = z.output<typeof sourceRow>;
type Polity = z.output<typeof polityRow>;
type PolityName = z.output<typeof nameRow>;
type PolityParent = z.output<typeof parentRow>;
type PolityType = z.output<typeof typeRow>;

/**
 * A GEDCOM date. `date1` and `date2` are `1850`, `1850-03` or `1850-03-15`.
 * `earliest` and `latest` are ISO days, both inclusive. As a Validity it runs
 * from `earliestDay` to `latestDay + 1`, so `isCurrentOn` applies.
 * `precision` is the coarser of the stored dates.
 */
export type FuzzyDate = {
    date1: string;
    date2?: string;
    earliest: string;
    earliestDay: Day;
    latest: string;
    latestDay: Day;
    precision: Precision;
    qualifier: Qualifier;
} & Validity;
export type FuzzyDateError = 'no-such-day' | 'reversed' | 'syntax' | 'year';
export type Qualifier = 'ABT' | 'AFT' | 'BEF' | 'BET' | 'CAL' | 'EST' | 'EXACT' | 'FROM';
/** The parts of a Fuzzy date that its text shows. */
export type WrittenDate = Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'>;

/** An Account's id: a UUID, made only by `parseAccountId`. */
export type AccountId = {
    brand: 'AccountId';
} & string;
/** A Person's id: a UUIDv7 the client sends, made only by `parsePersonId`. */
export type PersonId = {
    brand: 'PersonId';
} & string;
/** A Pin's id: a UUID the client sends. Only `parsePinId` makes it. */
export type PinId = {
    brand: 'PinId';
} & string;
/** A Place's id: a UUID the client sends. Only `parsePlaceId` makes it. */
export type PlaceId = {
    brand: 'PlaceId';
} & string;
/** A Relationship's id: a UUID the client sends. Only `parseRelationshipId` makes it. */
export type RelationshipId = {
    brand: 'RelationshipId';
} & string;
/** A Tree's id: a UUID, made only by `parseTreeId`. */
export type TreeId = {
    brand: 'TreeId';
} & string;

/** Places that overlap: the keys of the Places, the Pins they hold, and the mean of the Pin points. */
export type CloseGroup = {
    count: number;
    keys: string[];
    middle: [number, number];
};
/** A Place that shows Pins: how many, and where, as longitude and latitude. */
export type ClosePoint = {
    count: number;
    key: string;
    position: [number, number];
};
/**
 * One land that two or more Polities claim: the shared geometry, the days that all claims hold,
 * and the claims. `versions` starts with the claim that started first.
 */
export type ContestedArea = {
    geometry: BoundaryVersion['geometry'];
    versions: BoundaryVersion[];
} & Validity;
/** A ring of a fan of Pins: its radius in px and the number of Pins on it. */
export type FanRing = {
    count: number;
    radius: number;
};
/** Where a Pin of a fan sits: its ring, counted from 0, and its offset in px from the Place, with y down. */
export type FanSpot = {
    ring: number;
    x: number;
    y: number;
};
/** A one-click way out of a problem: the day to go to, shown at `precision`. */
export type Fix = {
    day: Day;
    label: string;
    precision: Precision;
};
/** The stripes of the hatch of a contested area, in CSS px: `stripe` wide, `period` apart across the stripes. */
export type Hatch = {
    colour: string;
    opacity: number;
    period: number;
    stripe: number;
};
/** The RGBA pixels of a square tile, as `addImage` takes them. */
export type HatchTile = {
    data: Uint8ClampedArray;
    height: number;
    width: number;
};
export type PolityCollection = {
    features: PolityFeature[];
    type: 'FeatureCollection';
};
/** A boundary or a label feature of the `polities` source, with its `kind`, `polity` and dates in `properties`. */
export type PolityFeature = {
    geometry: {
        coordinates: number[];
        type: 'Point';
    } | BoundaryVersion['geometry'];
    properties: Record<string, boolean | null | number | string>;
    type: 'Feature';
};
export type Precision = 'day' | 'month' | 'year';
export type Problem = {
    fix?: Fix;
    message: string;
};

/** The most Persons a list returns: the NFR sizing of a Tree, so a response has a cap. */
declare const MAX_LISTED = 2000;
/** The caps of a name and of notes, so a form can stop typing at the same point. */
declare const MAX_NAME = 200;
declare const MAX_NOTES = 10000;
/** What a client may save (PPL-01): no field is required, and the schema trims and caps text. */
declare const personInputSchema: z.ZodObject<{
    birth: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    death: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    deceased: z.ZodDefault<z.ZodBoolean>;
    givenNames: z.ZodDefault<z.ZodString>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    maidenName: z.ZodDefault<z.ZodString>;
    notes: z.ZodDefault<z.ZodString>;
    sex: z.ZodDefault<z.ZodEnum<{
        F: "F";
        M: "M";
        U: "U";
        X: "X";
    }>>;
    surname: z.ZodDefault<z.ZodString>;
    variants: z.ZodDefault<z.ZodArray<z.ZodString>>;
}, z.core.$strip>;
/** What the form saves (PPL-01): `personInputSchema` with given names and surname required. */
declare const personFormSchema: z.ZodObject<{
    birth: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    death: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    deceased: z.ZodDefault<z.ZodBoolean>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    maidenName: z.ZodDefault<z.ZodString>;
    notes: z.ZodDefault<z.ZodString>;
    sex: z.ZodDefault<z.ZodEnum<{
        F: "F";
        M: "M";
        U: "U";
        X: "X";
    }>>;
    variants: z.ZodDefault<z.ZodArray<z.ZodString>>;
    givenNames: z.ZodDefault<z.ZodString>;
    surname: z.ZodDefault<z.ZodString>;
}, z.core.$strip>;

/** A saved Person. `version` counts saves; an update names the one it read. */
export type Person = {
    version: number;
} & PersonInput;
/** The error kind of each form field that failed. A kind never holds input text. */
export type PersonFieldErrors = {
    fields: {
        birth?: FuzzyDateError;
        death?: FuzzyDateError;
        givenNames?: 'required';
        surname?: 'required';
        variants?: 'too-many';
    };
};
/** What a client saves. A name or note with nothing in it is the empty string. */
export type PersonInput = z.output<typeof personInputSchema>;
/**
 * One row of the People list. The server shortens the dates to text and leaves out the notes, so
 * a notes text never reaches the browser.
 */
export type PersonSummary = {
    /** Short text for the birth date. Empty is unknown. */
    born: string;
    /** Full reading of the birth date, such as "Before 1840". Empty is unknown. */
    bornReading: string;
    deceased: boolean;
    /** Short text for the death date. Empty is unknown. */
    died: string;
    /** Full reading of the death date. Empty is unknown. */
    diedReading: string;
    givenNames: string;
    id: string;
    maidenName: string;
    surname: string;
    variants: string[];
};
/** A Person as a Viewer sees it. The server derives `living` on read and never stores it. */
export type PersonView = {
    living: boolean;
} & Person;
/** GEDCOM 7 codes: male, female, intersex (X) and unknown. */
export type Sex = PersonInput['sex'];

/** Each Event type, in the order of `EVENT_TYPES`. */
declare const ALL_EVENTS: PinEventType[];
/** The directions of the Branch filter. */
declare const BRANCHES: readonly ["ancestors", "descendants"];
/**
 * The filters with no filter active: each Event type is on, the Person is "Anyone", Branch is
 * "Everyone" and no surname token is set. It is the start value, and the value of "Clear filters".
 */
declare const NO_FILTERS: PinFilters;
/**
 * The number of active fields, for the badge of the Filters tab. The Event type field is active
 * when a chip is off, Person when one is picked and Surname when it holds a token. Branch is active
 * when it has a direction and a Person (D2).
 */
declare const activeFields: ({ branch, branchPerson, events, person, surnames, }: PinFilters) => number;
/**
 * A test of a Pin against the filters: its Event type is on, it belongs to the picked Person, to a
 * Person that a token keeps and to the branch. The tokens and the branch run over the Persons and
 * the links once, so each Pin costs one `Set` lookup for each (NFR-01).
 */
declare const pinKeeper: ({ branch, branchPerson, events, person, surnames }: PinFilters, { links, people, }: {
    links: readonly ParentLink[];
    people: readonly PersonSummary[];
}) => ((pin: Pick<MapPin, "eventType" | "personId">) => boolean);
/**
 * The filters with a new Branch direction. A change between the two directions keeps the Person; a
 * change to "Everyone" clears it (D3).
 */
declare const withBranch: (filters: PinFilters, branch: "" | Branch) => PinFilters;

/** The caps of a Pin's address and sources. A form uses them to set the same limit. */
declare const MAX_ADDRESS = 500;
declare const MAX_SOURCES = 10000;
/** The most Pins that `listPins` and `listPinsOn` return, ordered by id (a Tree holds 10,000). */
declare const MAX_PINS = 10000;
/**
 * The Event types (PIN-03), in the order of `EVENT_ORDER` in `lib/ui`: `lib/ui` may not import
 * the domain, so a test keeps the two lists equal. `land` is land ownership and `baptism` is
 * baptism or christening.
 */
declare const EVENT_TYPES: readonly ["birth", "baptism", "residence", "marriage", "divorce", "death", "burial", "land", "occupation", "other"];
/** What a client may save for a Pin (PIN-03): a Person at a Place on a date. */
declare const pinInputSchema: z.ZodObject<{
    address: z.ZodDefault<z.ZodString>;
    date: z.ZodPipe<z.ZodString, z.ZodTransform<import("../dates/types.ts").FuzzyDate, string>>;
    eventType: z.ZodEnum<{
        other: "other";
        baptism: "baptism";
        birth: "birth";
        burial: "burial";
        death: "death";
        divorce: "divorce";
        land: "land";
        marriage: "marriage";
        occupation: "occupation";
        residence: "residence";
    }>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PinId, string>>;
    notes: z.ZodDefault<z.ZodString>;
    personId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    placeId: z.ZodOptional<z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>>;
    sources: z.ZodDefault<z.ZodString>;
}, z.core.$strict>;
/** What `createPinAction` takes: `pinInputSchema` with `place` in the place of `placeId`. */
declare const pinFormSchema: z.ZodObject<{
    place: z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"new">;
        name: z.ZodOptional<z.ZodString>;
        id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>;
        latitude: z.ZodNumber;
        longitude: z.ZodNumber;
        precision: z.ZodDefault<z.ZodEnum<{
            approximate: "approximate";
            street: "street";
            building: "building";
            erf: "erf";
            farm: "farm";
            suburb: "suburb";
            town: "town";
            district: "district";
            province: "province";
        }>>;
    }, z.core.$strict>, z.ZodObject<{
        id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>;
        kind: z.ZodLiteral<"existing">;
        name: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        kind: z.ZodLiteral<"none">;
    }, z.core.$strict>], "kind">;
    address: z.ZodDefault<z.ZodString>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PinId, string>>;
    date: z.ZodPipe<z.ZodString, z.ZodTransform<import("../dates/types.ts").FuzzyDate, string>>;
    eventType: z.ZodEnum<{
        other: "other";
        baptism: "baptism";
        birth: "birth";
        burial: "burial";
        death: "death";
        divorce: "divorce";
        land: "land";
        marriage: "marriage";
        occupation: "occupation";
        residence: "residence";
    }>;
    personId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    sources: z.ZodDefault<z.ZodString>;
    notes: z.ZodDefault<z.ZodString>;
}, z.core.$strict>;
/**
 * What `updatePinAction` takes: `pinFormSchema` with the `version` that the client read, and a
 * Place that stays, is an existing Place, is a new point or is none. "Stays" carries no precision:
 * an update never changes a Place that other Pins hold.
 */
declare const pinUpdateSchema: z.ZodObject<{
    place: z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"new">;
        name: z.ZodOptional<z.ZodString>;
        id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>;
        latitude: z.ZodNumber;
        longitude: z.ZodNumber;
        precision: z.ZodDefault<z.ZodEnum<{
            approximate: "approximate";
            street: "street";
            building: "building";
            erf: "erf";
            farm: "farm";
            suburb: "suburb";
            town: "town";
            district: "district";
            province: "province";
        }>>;
    }, z.core.$strict>, z.ZodObject<{
        id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>;
        kind: z.ZodLiteral<"existing">;
        name: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        kind: z.ZodLiteral<"none">;
    }, z.core.$strict>, z.ZodObject<{
        kind: z.ZodLiteral<"stays">;
        name: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>], "kind">;
    version: z.ZodNumber;
    address: z.ZodDefault<z.ZodString>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PinId, string>>;
    date: z.ZodPipe<z.ZodString, z.ZodTransform<import("../dates/types.ts").FuzzyDate, string>>;
    eventType: z.ZodEnum<{
        other: "other";
        baptism: "baptism";
        birth: "birth";
        burial: "burial";
        death: "death";
        divorce: "divorce";
        land: "land";
        marriage: "marriage";
        occupation: "occupation";
        residence: "residence";
    }>;
    personId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    sources: z.ZodDefault<z.ZodString>;
    notes: z.ZodDefault<z.ZodString>;
}, z.core.$strict>;

/** The direction of the Branch filter. */
export type Branch = (typeof BRANCHES)[number];
/** A row of `ChainRows`. `days` is there only if the chain changes. `type` is the data type with a capital first letter, such as "Province". */
export type ChainRow = {
    contested?: true;
    days?: string;
    name: string;
    type?: string;
};
/**
 * What `checkPin` returns: the Pin, its new Place for a new point, and the `name` that the form
 * gives its Place.
 */
export type CheckedPin = {
    name?: string;
    pin: PinInput;
    place?: PlaceInput;
};
/**
 * What `checkPinUpdate` returns: the Pin without a Place id, the `name` for its Place, the new
 * Place for a new point, the id of an existing Place, `none` if the update removes the Place, and
 * the `version` that the client read.
 */
export type CheckedPinUpdate = {
    name?: string;
    none?: true;
    pin: Omit<PinInput, 'placeId'>;
    place?: PlaceInput;
    placeId?: PinInput['placeId'];
    version: number;
};
/** What `firstPinOf` finds. `none`: the Person has no Pin. `off-map`: the map can show no Pin. `hidden`: the filters hide each Pin that the map can show; the Pin is the first of them. `kept`: the first Pin that the filters keep. `day` is the Map date for the Pin. An Unmapped pin shows in the ocean group. */
export type FirstPin = {
    day: Day;
    kind: 'hidden' | 'kept';
    pin: MapPin | UnmappedPin;
} | {
    kind: 'none';
} | {
    kind: 'off-map';
};
/** The size of the halo of an uncertain Pin: the larger the step, the less sure the date. */
export type HaloStep = 'far' | 'month' | 'near' | 'year';
/** What `inferPlaces` finds: the Pins that have a Place, own or inferred, and the Pins with none (PIN-10). */
export type InferredPins = {
    placed: PlacedPin[];
    unmapped: SpannedPin[];
};
/** A `MapPin` of one Person's list, with the name of its Place if it has one, and its chain (PIN-05). */
export type ListedPin = {
    chain: PolityPart[];
    placeName?: string;
} & MapPin;
/**
 * What the map needs of a Pin (NFR-03): the position of its Place, the span of its record, its event type and the
 * parts of its date. `date2` is there only for a Pin with two dates. It holds the id of its
 * Place, so "Add a pin here" can join that Place. It holds the Person id, so the filters can match
 * a Person. It holds no address, source or note. `inferredFrom` is there only for a Pin with no Place
 * of its own: it is the id of the Pin that gave the Place (PIN-10).
 */
export type MapPin = {
    eventType: PinEventType;
    id: Pin['id'];
    inferredFrom?: Pin['id'];
    personId: PinInput['personId'];
    placeId: Place['id'];
    span: Validity;
} & Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'> & Pick<Place, 'latitude' | 'longitude'>;
/** The reason that the map cannot show a Pin (D3, D5). The first that applies wins. */
export type OffMapReason = 'before-map' | 'outside-life' | 'outside-map';
/**
 * What the route of one Person's Pins answers: the Person, their Pins in order (EXP-05) and their
 * Unmapped pins (PIN-10).
 */
export type PersonPins = {
    person: PersonSummary;
    pins: ListedPin[];
    unmapped: UnmappedPin[];
};
/** A saved Pin. `version` starts at 1 and rises by 1 for each update. */
export type Pin = {
    version: number;
} & PinInput;
/**
 * What the popup shows of a Pin beyond the Pin of the map (PIN-02), the precision of its Place, and
 * the names of its Place with the `version` that one read gave with them (EXP-04). It holds no date
 * of the Pin.
 */
export type PinDetails = {
    address: PinInput['address'];
    chain: PolityPart[];
    eventType: PinEventType;
    givenNames: string;
    placeNames: PlaceName[];
    placeVersion: Place['version'];
    precision: Place['precision'];
    surname: string;
};
/**
 * What the edit form needs of a Pin (PIN-02): the form fields, the date as text, the point and
 * precision of its Place, and the `version`. It holds no Pin id or Place id.
 */
export type PinEditFields = {
    date: string;
    /** The Pin that gives this Pin its Place (PIN-10), for the hint of the form. */
    inferred?: PinInferred;
    personId: PinInput['personId'];
    version: number;
} & Partial<Pick<Place, 'latitude' | 'longitude' | 'precision'>> & Pick<PinInput, 'address' | 'eventType' | 'notes' | 'sources'>;
/** The kind of life event a Pin records. `lib/ui/types.ts` has the same list for the UI, as `EventType`. The names differ because the design system bundle declares both in one file. */
export type PinEventType = PinInput['eventType'];
/** The error kind of each form field that failed. A kind never holds input text. */
export type PinFieldErrors = {
    fields: {
        address?: 'too-long';
        date?: 'required' | FuzzyDateError;
        eventType?: 'required' | 'unknown';
        latitude?: 'not-a-number' | 'out-of-range' | 'required';
        longitude?: 'not-a-number' | 'out-of-range' | 'required';
        name?: 'too-long';
        notes?: 'too-long';
        personId?: 'required';
        place?: 'required';
        precision?: 'unknown';
        sources?: 'too-long';
    };
};
/**
 * The filters of the map's Filters tab. `events` holds the Event types whose chips are on. `person`
 * is a Person id, and the empty string is "Anyone". `surnames` holds the tokens of the Surname field.
 * `branch` is a direction, and the empty string is "Everyone". `branchPerson` is the Person of the
 * branch. Branch is active only when both are set.
 */
export type PinFilters = {
    branch: '' | Branch;
    branchPerson: '' | PinInput['personId'];
    events: PinEventType[];
    person: '' | PinInput['personId'];
    surnames: string[];
};
/**
 * Places whose Pins show as one marker on a day and a zoom (EXP-08). `key` is the first Place key,
 * `middle` the mean of the Pin points (longitude, latitude) and `places` the Place keys. `pins` is in
 * time order. `zoomTo` gives the zoom that a press goes to; with none, the Pins fan out.
 */
export type PinGroup = {
    key: string;
    middle: [number, number];
    pins: ShownPin[];
    places: string[];
    zoomTo?: () => number;
};
/** What `pinGroups` gives: the groups, and the key of each Place that shows one Pin and is far from the rest. */
export type PinGroups = {
    groups: PinGroup[];
    single: string[];
};
/**
 * What the hint of the edit form needs of the Pin that gives a Pin its Place: its event type, the
 * parts of its date and the name of the Place on the first order day of the edited Pin. It holds no
 * Pin id or Place id (NFR-10). `placeName` is absent if the Place has no name on that day.
 */
export type PinInferred = {
    eventType: PinEventType;
    placeName?: string;
} & Pick<FuzzyDate, 'date1' | 'date2' | 'qualifier'>;
/** What a client saves for a Pin. */
export type PinInput = z.output<typeof pinInputSchema>;
/**
 * A Pin with its Place. `inferredFrom` is there only if the Place is inferred: it is the id of the
 * Pin that gave it, and `placeId` is the Place of that Pin (PIN-10).
 */
export type PlacedPin = {
    inferredFrom?: Pin['id'];
} & SpannedPin;
/** What `placePinsOf` finds: `shown`, `jump` to the day of the nearest kept Pin, `hidden` by the filters, or `none` the map can show. */
export type PlacePins = {
    day: Day;
    kind: 'jump';
} | {
    kind: 'hidden' | 'none' | 'shown';
};
/** What a save answers: the `MapPin` of the saved Pin and its chain of Polities (PIN-05). A Pin with no Place has no `pin` and an empty chain (PIN-10). */
export type SavedPin = {
    chain: PolityPart[];
    pin?: MapPin;
};
/** A `MapPin` with the days on which the map shows it (`shownDays`). */
export type ShownPin = {
    shown: Validity;
} & MapPin;
/** A Pin with the days of its record: its date clipped by the birth and death of its Person. */
export type SpannedPin = {
    span: Validity;
} & Pin;
/** What the Tree read answers: the Pins that have a Place, own or inferred, and the Unmapped pins (PIN-10). */
export type TreePins = {
    pins: MapPin[];
    unmapped: UnmappedPin[];
};
/**
 * A Pin of a Person with no Pin that has a Place (PIN-10). It holds the fields of a `MapPin` except
 * the Place and the Pin that gave it, so the filters and the order read it as they read a `MapPin`.
 */
export type UnmappedPin = Omit<MapPin, 'inferredFrom' | 'latitude' | 'longitude' | 'placeId'>;

/**
 * The most Places a list returns. Each Pin may have its own Place, and the map checks 10,000 Pins,
 * so this matches `MAX_RELATIONSHIPS`.
 */
declare const MAX_PLACES = 10000;
/** The most names a save gives one Place, so a request has a known size. */
declare const MAX_PLACE_NAMES = 20;
/** How exactly a Place is known (PIN-02): `street` is street address and `town` is town or city. */
declare const PLACE_PRECISIONS: readonly ["street", "building", "erf", "farm", "suburb", "town", "district", "province", "approximate"];
/** The largest latitude and longitude in degrees, north or south and east or west of zero. */
declare const MAX_LATITUDE = 90;
declare const MAX_LONGITUDE = 180;
/** What a client may save for a Place (PIN-02). A map click gives no precision, so it defaults. */
declare const placeInputSchema: z.ZodObject<{
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>;
    latitude: z.ZodNumber;
    longitude: z.ZodNumber;
    precision: z.ZodDefault<z.ZodEnum<{
        approximate: "approximate";
        street: "street";
        building: "building";
        erf: "erf";
        farm: "farm";
        suburb: "suburb";
        town: "town";
        district: "district";
        province: "province";
    }>>;
}, z.core.$strict>;
/**
 * One name of a Place with its optional dates, as text. A To before its From adds the issue
 * `to-before-from` on `to`, which a date that does not read cannot add.
 */
declare const placeNameSchema: z.ZodObject<{
    from: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    name: z.ZodString;
    to: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
}, z.core.$strict>;
/**
 * What a client saves for the names of one Place (EXP-04): the whole list, so a save replaces the
 * names. A name may start and end in one year (D9).
 */
declare const placeNamesInputSchema: z.ZodObject<{
    names: z.ZodArray<z.ZodObject<{
        from: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
        name: z.ZodString;
        to: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    }, z.core.$strict>>;
    placeId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PlaceId, string>>;
}, z.core.$strict>;

/**
 * The address lookup port (PIN-01). `find` gives the suggestions for an address, an empty list for
 * no match, or `unavailable`. It never throws, and its result holds no address.
 */
export type AddressLookup = {
    find: (address: string) => Promise<Result<Suggestion[], 'unavailable'>>;
};
/** Why a text is not a point: `dms` is degrees, minutes and seconds, which the form does not read. */
export type CoordinateError = 'dms' | 'not-decimal' | 'out-of-range' | 'required';
/**
 * A Place that matched the search text. `name` is the name of its row. `also` is the name on the
 * Map date, when the row shows another name.
 */
export type FoundPlace = {
    also?: string;
    name: string;
    place: NamedPlace;
};
/** A Place with its names, as `/data/places` sends it. */
export type NamedPlace = {
    names: PlaceName[];
} & Place;
/** One row of the "Place names" dialog, as the text of its three fields. */
export type NameRow = {
    from: string;
    name: string;
    to: string;
};
/** The error of each field of one row. A field with no error has no key. */
export type NameRowErrors = Partial<NameRow>;
/** A saved Place. `version` starts at 1 and rises by 1 for each update. */
export type Place = {
    version: number;
} & PlaceInput;
/** What a client saves for a Place. */
export type PlaceInput = z.output<typeof placeInputSchema>;
/** A Place and the names of it that match the search text, in the saved order. */
export type PlaceMatch = {
    matches: string[];
    place: NamedPlace;
};
/** One name of a Place, with optional From and To dates. */
export type PlaceName = PlaceNamesInput['names'][number];
/**
 * The saved names of one Place, in the order of D8. `version` is the Place `version` that the store
 * read with these names, so a save that sends it conflicts if the names changed since.
 */
export type PlaceNames = {
    placeId: PlaceId;
    version: number;
} & Pick<PlaceNamesInput, 'names'>;
/** What a client saves for the names of a Place: the whole list. */
export type PlaceNamesInput = z.output<typeof placeNamesInputSchema>;
/** The text that a client sends for `PlaceNamesInput`: the dates are text, and the action parses them. */
export type PlaceNamesRequest = z.input<typeof placeNamesInputSchema>;
/** How exactly a Place is known. Not the `Precision` of a date. */
export type PlacePrecision = PlaceInput['precision'];
/** One address match: a point inside the map bounds, its name, and where it lies. */
export type Suggestion = {
    name: string;
    province?: string;
    town?: string;
} & Pick<PlaceInput, 'latitude' | 'longitude' | 'precision'>;

/**
 * The most Relationships a list returns. A Tree holds about 2,000 Persons (NFR sizing) and about
 * 4,000 Relationships, so this leaves 2.5 times headroom.
 */
declare const MAX_RELATIONSHIPS = 10000;
/** The issue message of a divorce before the marriage; `checkRelationshipInput` reads it. */
declare const DIVORCE_BEFORE_MARRIAGE = "divorce is before marriage";
/** What a client saves for a Relationship (PPL-02): a parent has a subtype, a spouse has dates. */
declare const relationshipInputSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    childId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").RelationshipId, string>>;
    parentId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    subtype: z.ZodEnum<{
        step: "step";
        adoptive: "adoptive";
        biological: "biological";
    }>;
    type: z.ZodLiteral<"parent">;
}, z.core.$strict>, z.ZodObject<{
    divorce: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    id: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").RelationshipId, string>>;
    marriage: z.ZodOptional<z.ZodPipe<z.ZodOptional<z.ZodString>, z.ZodTransform<import("../dates/types.ts").FuzzyDate | undefined, string | undefined>>>;
    personAId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    personBId: z.ZodPipe<z.ZodString, z.ZodTransform<import("../ids/types.ts").PersonId, string>>;
    type: z.ZodLiteral<"spouse">;
}, z.core.$strict>], "type">;

/** A biological or adoptive parent link, as the Branch filter reads it. */
export type ParentLink = Pick<Extract<RelationshipInput, {
    type: 'parent';
}>, 'childId' | 'parentId'>;
/** How a parent is related to a child. */
export type ParentSubtype = Extract<RelationshipInput, {
    type: 'parent';
}>['subtype'];
/** Why `checkRelationship` refuses an input. */
export type Refusal = 'cycle' | 'duplicate' | 'self' | 'third-biological-parent';
/** A Relationship of one Person, with the Person at its other end. */
export type RelatedPerson = {
    person: PersonView;
    relationship: Relationship;
};
/** A saved Relationship. */
export type Relationship = {
    version: number;
} & RelationshipInput;
/** The three groups of the Relationships of a Person. */
export type RelationshipGroup = 'children' | 'parents' | 'spouses';
/** What a client saves for a Relationship. */
export type RelationshipInput = z.output<typeof relationshipInputSchema>;
/** Every result code of the Relationship actions: a refusal, a store error or an input error. */
export type RelationshipSaveError = 'conflict' | 'divorce-before-marriage' | 'invalid' | 'not-found' | 'tree-full' | Refusal;

/** An expected outcome: a value, or a named failure. Expected failures don't throw. */
export type Result<T, E> = {
    error: E;
    ok: false;
} | {
    ok: true;
    value: T;
};

/** The days a fact holds: `[validFrom, validTo)`, so `validTo` is exclusive; null = still current. */
export type Validity = {
    validFrom: Day;
    validTo: Day | null;
};

/** The rows of the Legend, in the order it draws them. */
declare const LEGEND_ROWS: readonly ["border", "approximate", "area", "contested", "uncertain", "inferred", "noPlace", "events"];
/** The rows that `Legend` draws with no `rows` prop: each row but `area`, `inferred` and `noPlace`, so a board that mounts it with no rows keeps its look. */
declare const BASE_LEGEND_ROWS: ("border" | "approximate" | "contested" | "uncertain" | "events")[];

export type Epoch = {
    label?: string;
    year: number;
};
export type EventType = keyof typeof EVENT_PATHS;
/** A row of the Legend: the recorded border, the dashed border, the hatch, the halo or the Event glyphs. */
export type LegendRow = (typeof LEGEND_ROWS)[number];

type Base = {
    /** Fills the width of its container. */
    full?: boolean;
    /** A leading icon, or the only content of an icon-only Button. */
    icon?: IconName;
    /** Fully round, as Play. */
    round?: boolean;
    /** Heights 48, 40, 28 and 28. */
    size?: 'l' | 'm' | 's' | 'xs';
    state?: ControlState;
    variant?: 'primary' | 'secondary';
    /** Lets the label wrap when the container is narrower than the Button, as at 200% text. The height grows from that of size m. */
    wrap?: boolean;
};
type Busy = {
    /** The busy text. While set, the Button shows a spinner and it, and is disabled. */
    busy?: string;
};
type Content = {
    children: ReactNode;
    label?: string;
} | ({
    children?: never;
    icon: IconName;
    label: string;
} & NotBusy);
type ElementProps = ({
    disabled?: never;
    href: string;
} & Base & NotBusy & Omit<ComponentProps<'a'>, 'href' | Omitted>) | ({
    href?: never;
} & Base & Busy & Omit<ComponentProps<'button'>, Omitted>);
type NotBusy = {
    busy?: never;
};
type Omitted = 'aria-label' | 'children' | 'className';
/**
 * An action: primary for the one main action in a view, secondary for the rest.
 * With an `href` it draws the `LinkContext` link with the same look and states.
 */
export declare const Button: ({ busy, children, full, icon, label, round, size, state, variant, wrap, ...rest }: Content & ElementProps) => import("react").JSX.Element;
export type ButtonProps = Parameters<typeof Button>[0];

/** An action shown only as an icon, such as zoom, close or step, named by its `label`. */
export declare const IconButton: ({ label, state, variant, ...rest }: {
    label: string;
    state?: ControlState;
    /** `raised` is 48px with a shadow and no border, for a button over the map. */
    variant?: "raised";
} & Omit<ComponentProps<"button">, "aria-label" | "className">) => import("react").JSX.Element;
export type IconButtonProps = Parameters<typeof IconButton>[0];

/** A pill that turns one filter on or off, such as an Event type. */
export declare const Chip: ({ children, glyph, on, state, ...rest }: {
    /** The Event type this chip filters on; its glyph leads the label. */
    glyph?: EventType;
    on: boolean;
    state?: ControlState;
} & Omit<ComponentProps<"button">, "aria-pressed" | "className">) => import("react").JSX.Element;
/** A chosen value with a × that removes it. The × is 26px with a 44px hit area. */
export declare const RemovableChip: ({ disabled, onRemove, state, value, }: {
    disabled?: boolean;
    onRemove?: () => void;
    /** Shown on the ×, the control inside. */
    state?: ControlState;
    value: string;
}) => import("react").JSX.Element;
export type ChipProps = Parameters<typeof Chip>[0];
export type RemovableChipProps = Parameters<typeof RemovableChip>[0];

/** A labelled set of toggle chips that wraps. */
export declare const ChipGroup: ({ label, onToggle, options, selected, }: {
    label: string;
    onToggle: (value: string) => void;
    options: ChipOption[];
    selected: string[];
}) => import("react").JSX.Element;
export type ChipGroupProps = Parameters<typeof ChipGroup>[0];

/** One choice from a few, as radios: the arrow keys move the choice. */
export declare const Segmented: ({ disabled, label, name, onChange, options, value, }: {
    disabled?: boolean;
    label: string;
    name: string;
    onChange?: (value: string) => void;
    options: Segment[];
    value: string;
}) => import("react").JSX.Element;
export type SegmentedProps = Parameters<typeof Segmented>[0];

/** A row of tabs that switches panels, such as Layers and Filters. */
export declare const Tabs: ({ disabled, fill, label, onSelect, selected, tabs, }: {
    disabled?: boolean;
    /** The tabs share the row, 44 tall (a phone sheet head). */
    fill?: boolean;
    label: string;
    onSelect?: (value: string) => void;
    selected: string;
    tabs: Tab[];
}) => import("react").JSX.Element;
export type TabsProps = Parameters<typeof Tabs>[0];

/**
 * An anchor has no disabled state, so a disabled link is plain text that says so.
 * With `onClick` and no `href` it is a `<button>` with the same look.
 */
export declare const TextLink: ({ children, disabled, href, onClick, size, state, ...rest }: {
    disabled?: boolean;
    /** Required unless `disabled` or `onClick`. */
    href?: string;
    onClick?: () => void;
    /** `small` is 13 / 20, for dense surfaces such as the Sources dialog. */
    size?: "small";
    state?: ControlState;
} & Omit<ComponentProps<"a">, "className" | "onClick">) => import("react").JSX.Element;
export type TextLinkProps = Parameters<typeof TextLink>[0];

/** With `href` it is a link and takes the attributes of one. Without it, it is a label and takes none. */
type ArrowLinkForm = ({
    [Name in keyof LinkAttributes]?: never;
} & {
    children?: ReactNode;
    href?: undefined;
    state?: undefined;
}) | ({
    children?: ReactNode;
    href: string;
    state?: ControlState;
} & LinkAttributes);
type LinkAttributes = Omit<ComponentProps<'a'>, 'children' | 'className' | 'href' | 'key'>;
/**
 * A text and the forward icon, in the link font with no underline. With `href` it is a link. Without
 * `href` it is a label, for use inside a row that is one link: it turns `--brand-pressed` while that
 * link is pressed.
 */
export declare const ArrowLink: (props: ArrowLinkForm) => import("react").JSX.Element;
export type ArrowLinkProps = Parameters<typeof ArrowLink>[0];

/** A keyboard key, drawn in mono. In a sentence it is read as part of it; `decorative` hides it when the control carries `aria-keyshortcuts`. */
export declare const KeyHint: ({ children, decorative, }: {
    children: string;
    decorative?: boolean;
}) => import("react").JSX.Element;
export type KeyHintProps = Parameters<typeof KeyHint>[0];

/**
 * The bar fixed to the bottom of the window, with the page's buttons as children: a primary, then a secondary.
 * Save is `type='submit'` with a `form` attribute, because the bar sits outside the page's form.
 * It draws a spacer of its own height, so the end of the page is not behind it.
 */
export declare const ActionBar: ({ children }: {
    children: ReactNode;
}) => import("react").JSX.Element;
export type ActionBarProps = Parameters<typeof ActionBar>[0];

/**
 * One row of the people list, and one link to edit the Person. The page gives each date as short
 * text and as a reading (see `PersonDates`). With `relationshipsHref` or `pinsHref` the row also
 * has a "Relationships" link, a "Pins" link, or both, so it is a `div` with up to three links.
 * With `form='phone'` the row is a `div` with no edit link: the name, then the line of dates and
 * the note. With `pinsHref` it also has a "Pins" link at its end.
 */
export declare const PersonRow: ({ born, bornReading, deceased, died, diedReading, form, givenNames, href, maidenName, matchedVariant, pinsHref, relationshipsHref, state, surname, ...rest }: {
    /** `phone`: a row with no edit link. */
    form?: "phone";
    givenNames: string;
    href: string;
    maidenName?: string;
    /** A spelling variant that matched the filter when the name did not. */
    matchedVariant?: string;
    /** Adds a "Pins" link: after "Relationships" on a desktop, at the end of the row on a phone. */
    pinsHref?: string;
    /** Adds a "Relationships" link beside the edit link. */
    relationshipsHref?: string;
    state?: ControlState;
    surname: string;
} & Omit<ComponentProps<"a">, "children" | "className" | "href"> & PersonDates) => import("react").JSX.Element;
export type PersonRowProps = Parameters<typeof PersonRow>[0];

declare const SUBTYPES: {
    adoptive: string;
    biological: string;
    step: string;
};
/**
 * One relationship of a Person. It shows the other Person's name and the line of dates. A parent
 * or child row adds the subtype. A spouse row adds the marriage and divorce dates. It has one
 * "Edit" link. It has no remove control and no phone form.
 */
export declare const RelationshipRow: ({ born, bornReading, deceased, died, diedReading, divorced, divorcedReading, givenNames, href, married, marriedReading, state, subtype, surname, }: {
    givenNames: string;
    /** The edit page of the relationship. */
    href: string;
    state?: ControlState;
    /** A parent or child link. A spouse link has none. */
    subtype?: keyof typeof SUBTYPES;
    surname: string;
} & PersonDates & SpouseDates) => import("react").JSX.Element;
export type RelationshipRowProps = Parameters<typeof RelationshipRow>[0];

/**
 * One Person in a picker. It shows the name and the line of dates. It also shows the note of
 * `PersonRow`. The whole row is one button that picks the Person. It has no phone form.
 */
export declare const PickerRow: ({ born, bornReading, deceased, died, diedReading, givenNames, maidenName, matchedVariant, state, surname, ...rest }: {
    givenNames: string;
    maidenName?: string;
    /** A spelling variant that matched the filter. */
    matchedVariant?: string;
    state?: ControlState;
    surname: string;
} & Omit<ComponentProps<"button">, "children" | "className" | "type"> & PersonDates) => import("react").JSX.Element;
export type PickerRowProps = Parameters<typeof PickerRow>[0];

/** A single-line field with its label and, below it, helper text or an error that replaces it. */
export declare const TextField: ({ date, defaultShown, error, helper, hideLabel, label, mark, shortcut, size, state, type, ...rest }: {
    /** The map date look: 180px wide, mono, centred. `fill` takes the width of its container instead. */
    date?: "fill" | boolean;
    /** A password starts shown, as text. */
    defaultShown?: boolean;
    /** The problem, shown under the field in place of `helper`. Marks the field as in error. */
    error?: ReactNode;
    helper?: ReactNode;
    /** Names the input without showing the label. */
    hideLabel?: boolean;
    label: string;
    /** Marks the field when its message is shown elsewhere, or as a warning. */
    mark?: "error" | "warning";
    /** A key that focuses the field when no text input has focus. A search field shows it as a hint. */
    shortcut?: string;
    /** `l` is the 48px sign-in field. */
    size?: "l";
    state?: ControlState;
    type?: "email" | "password" | "search" | "text";
} & Omit<ComponentProps<"input">, "className" | "id" | "size" | "type">) => import("react").JSX.Element;
export type TextFieldProps = Parameters<typeof TextField>[0];

type Lookup = {
    /** Shows the busy state of the Look up button while a lookup runs. */
    busy?: boolean;
    /** The results list or a message, under the row. */
    children?: ReactNode;
    label: string;
    /** Disables the Look up button. The button is also disabled while `busy`. */
    lookUpDisabled?: boolean;
    onLookUp: () => void;
} & Omit<ComponentProps<typeof TextField>, 'hideLabel' | 'label' | 'size'>;
/**
 * A text field with a Look up button at its end. The label sits above the row, and the input takes
 * its name from it. The button aligns to the top, so a message under the field never moves it.
 */
export declare const LookupField: ({ busy, children, label, lookUpDisabled, onLookUp, ...rest }: Lookup) => import("react").JSX.Element;
export type LookupFieldProps = Parameters<typeof LookupField>[0];

/** A multi-line field with its label and helper text. It resizes up and down only; long content scrolls inside it. */
export declare const TextAreaField: ({ error, helper, label, state, ...rest }: {
    /** The problem, shown under the field in place of `helper`. Marks the field as in error. */
    error?: ReactNode;
    helper?: ReactNode;
    label: string;
    state?: ControlState;
} & Omit<ComponentProps<"textarea">, "className" | "id">) => import("react").JSX.Element;
export type TextAreaFieldProps = Parameters<typeof TextAreaField>[0];

/** A checkbox with no label of its own: name it with `aria-label`, or use `CheckboxField`. */
export declare const Checkbox: ({ state, ...rest }: {
    state?: ControlState;
} & Omit<ComponentProps<"input">, "className" | "type">) => import("react").JSX.Element;
export type CheckboxProps = Parameters<typeof Checkbox>[0];

/** A checkbox with its label and, under it, an optional description the checkbox points to. */
export declare const CheckboxField: ({ description, label, plain, size, state, ...rest }: {
    /** Plain text under the label. It is not a live region. */
    description?: ReactNode;
    label: ReactNode;
    /** The sign-in form: a 15 / 22 label in ink-2 and no description. */
    plain?: boolean;
    /** `m` is a 44 row (Basemap and Pins); the default is 48 (Boundaries). */
    size?: "m";
    state?: ControlState;
} & Omit<ComponentProps<"input">, "aria-describedby" | "className" | "id" | "size" | "type">) => import("react").JSX.Element;
export type CheckboxFieldProps = Parameters<typeof CheckboxField>[0];

type DateFieldArgs = {
    /** Beside the field on the right: the step forward button. */
    after?: ReactNode;
    /** Beside the field on the left: the step back button. */
    before?: ReactNode;
    /** The last good date: what the map shows. */
    day: Day;
    /** Text to start with instead of the date; it is checked on the first render, unless `state` is `focus`. */
    defaultText?: string;
    /** The field takes the width the row leaves, as in the phone date sheet. */
    fill?: boolean;
    /** A typed date or a fix commits at the field's precision, never a finer one. */
    keepPrecision?: boolean;
    /** The last Map date: today. */
    max: Day;
    /** The first Map date. */
    min: Day;
    /** Something the app did, shown while it is passed; the caller clears it. */
    notice?: Notice;
    onChange: (day: Day, precision: Precision) => void;
    /** `above` opens the message over the field, for the dock at the bottom of the screen. */
    placement?: 'above' | 'below';
    precision: Precision;
    state?: ControlState;
};
type Notice = {
    text: string;
    tone: Extract<Tone, 'info' | 'warning'>;
};
/**
 * The typed Map date. It checks on Enter or when focus leaves, never while typing.
 * A bad date stays in the field with its problem until the next check; Esc puts the last good date back.
 */
export declare const DateField: (props: DateFieldArgs) => import("react").JSX.Element;
export type DateFieldProps = Parameters<typeof DateField>[0];

type FuzzyDateFieldArgs = {
    /** Text to start with. The field checks it on the first render, unless `state` is `focus`. */
    defaultValue?: string;
    /** A problem that the caller found, such as an empty date. The slot shows it after the field's own error, until a check reads the date. */
    error?: ReactNode;
    /** The slot shows it while the text is empty or does not read as a date. */
    helper?: ReactNode;
    label: string;
    state?: ControlState;
} & Omit<ComponentProps<'input'>, 'className' | 'defaultValue' | 'id' | 'onBlur' | 'onChange' | 'onKeyDown' | 'type' | 'value'>;
/**
 * A GEDCOM date typed as text. Under the input, one slot shows the helper, the reading of a
 * date that parses, or the error. It checks on Enter or when focus leaves, never while the user types.
 * An error stays with the text until the next check.
 */
export declare const FuzzyDateField: (props: FuzzyDateFieldArgs) => import("react").JSX.Element;
export type FuzzyDateFieldProps = Parameters<typeof FuzzyDateField>[0];

type ListProps = {
    /** The id of the row with the focus look: `id`, a hyphen and the Person's id. */
    activeId?: string;
    id: string;
    onPick: (person: PersonSummary) => void;
    /** The viewport point of the list's top left corner. */
    place?: {
        left: number;
        top: number;
    };
    /** The text that the user typed. The no-match notice quotes it. */
    query: string;
    /** Each match, with the spelling variant that matched. */
    rows: Rows;
};
type Rows = {
    person: PersonSummary;
    variant?: string;
}[];
/**
 * The list of a `PersonField`: a row for each match, or the no-match notice. It shows three rows
 * and scrolls past them. With `place` it is fixed at that point; without it, it sits in the flow.
 */
export declare const PersonFieldList: ({ activeId, id, onPick, place, query, rows, }: ListProps) => import("react").JSX.Element;
type PersonFieldArgs = {
    /** A Person to start with, picked. */
    defaultPerson?: PersonSummary;
    /** The problem, shown under the field. The field is also required. */
    error?: ReactNode;
    /** Called with the Person that a pick chose, and with `undefined` when the user types after a pick. */
    onChange: (person: PersonSummary | undefined) => void;
    /** Every Person of the Tree. The caller gives no empty list. */
    people: PersonSummary[];
    state?: ControlState;
};
/**
 * A text field that picks one Person (PIN-01). When the user types, the field filters the Persons
 * as the People list does, and a list of at most three rows opens under the field. The focus stays
 * in the text box: Down and Up move the active row, Enter picks it and Esc closes the list. When
 * the user types after a pick, the pick clears.
 */
export declare const PersonField: ({ defaultPerson, error, onChange, people, state, }: PersonFieldArgs) => import("react").JSX.Element;
export type PersonFieldProps = Parameters<typeof PersonField>[0];
export type PersonFieldListProps = Parameters<typeof PersonFieldList>[0];

type PlaceNameRowArgs = {
    /**
     * A count that the caller raises when it sets the dates of the row: a new count makes the date
     * fields read `row` again.
     */
    checks?: number;
    /** The message of each field that a check refused. */
    errors?: NameRowErrors;
    onChange: (row: NameRow) => void;
    onRemove: () => void;
    row: NameRow;
};
/** One name of a Place (EXP-04): the name, an optional From and To, and a button that removes it. */
export declare const PlaceNameRow: ({ checks, errors, onChange, onRemove, row, }: PlaceNameRowArgs) => import("react").JSX.Element;
export type PlaceNameRowProps = Parameters<typeof PlaceNameRow>[0];

/** A native select with its label and a drawn chevron. The open list is the browser's. */
export declare const SelectField: ({ error, hideLabel, label, options, state, ...rest }: {
    /** The problem, shown under the field. Marks the field as in error. */
    error?: ReactNode;
    /** Names the select without showing the label. */
    hideLabel?: boolean;
    label: string;
    options: {
        label: string;
        value: string;
    }[];
    state?: ControlState;
} & Omit<ComponentProps<"select">, "children" | "className" | "id">) => import("react").JSX.Element;
export type SelectFieldProps = Parameters<typeof SelectField>[0];

/** A field of removable chips with an input that adds the next one on Enter. */
export declare const TokenField: ({ defaultValues, disabled, error, helper, label, onChange, placeholder, state, values: controlled, }: {
    defaultValues?: string[];
    disabled?: boolean;
    /** The problem, shown under the field in place of `helper`. Marks the field as in error. */
    error?: ReactNode;
    helper?: ReactNode;
    label: string;
    onChange?: (values: string[]) => void;
    placeholder?: string;
    state?: ControlState;
    /** When given, the field shows these and only reports changes; the caller holds them. */
    values?: string[];
}) => import("react").JSX.Element;
export type TokenFieldProps = Parameters<typeof TokenField>[0];

/**
 * The map's search. `bar` is the desktop form: the Wordmark, a divider and the field, which owns "/".
 * `pill` is the phone's: the icon, the bare field and an `account` slot. With `results`, the field is
 * a combobox and the list hangs under the form (EXP-04): Down and Up move the active row, Enter picks
 * it. The first Esc closes the list, the next clears the text and the last leaves the field.
 */
export declare const SearchBar: ({ account, defaultOpen, empty, form, onPick, results, ...rest }: {
    /** The pill's trailing slot: the Avatar. */
    account?: ReactNode;
    form: "bar" | "pill";
} & SearchFieldProps) => import("react").JSX.Element;
export type SearchBarProps = Parameters<typeof SearchBar>[0];

/**
 * The card of Zoom in, Zoom out and Fit South Africa. At a limit a button is `aria-disabled`, stays in
 * the Tab order and skips its handler. `state` shows a look on Zoom in, for its component card.
 */
export declare const ZoomControls: ({ atMax, atMin, onFit, onZoomIn, onZoomOut, state, }: {
    atMax?: boolean;
    atMin?: boolean;
    onFit?: () => void;
    onZoomIn?: () => void;
    onZoomOut?: () => void;
    state?: ControlState;
}) => import("react").JSX.Element;
export type ZoomControlsProps = Parameters<typeof ZoomControls>[0];

/** The phone's one 48px button that opens Layers and filters. */
export declare const LayersButton: ({ state, ...rest }: {
    state?: ControlState;
} & Omit<ComponentProps<"button">, "aria-label" | "children" | "className">) => import("react").JSX.Element;
export type LayersButtonProps = Parameters<typeof LayersButton>[0];

/**
 * The map's "Add a pin" button (PIN-01): the primary Button, 40px high. It goes in the `action`
 * slot of `MapLayout`, which hides it on a phone.
 */
export declare const AddPinButton: ({ state, ...rest }: {
    state?: ControlState;
} & Omit<ComponentProps<"button">, "aria-label" | "children" | "className" | "type">) => import("react").JSX.Element;
export type AddPinButtonProps = Parameters<typeof AddPinButton>[0];

type DockProps = {
    /** Contested claims on the Map date. A desktop dock keeps the line of the note at none, so it does not move when a claim starts or ends. */
    contestedCount?: number;
    /** The days of the contested areas, drawn as hatched spans on the slider. */
    contestedDays?: Validity[];
    day: Day;
    /** Text the date field starts with instead of the date, checked on the first render. A design board sets it; the app does not. */
    defaultText?: string;
    /** The phone sheet only: content under the slider, such as the Pin popup. The sheet shows it when expanded. */
    details?: ReactNode;
    /** Epochs for Jump to; they are also the slider's ticks. */
    epochs?: Epoch[];
    lastDay: Day;
    /** The nearest day with a Boundary version, or `undefined` if none. A typed date that it does not return shows the warning. */
    nearestBorders?: (day: Day) => Day | undefined;
    onChange: (day: Day) => void;
    /** Play pressed, with the speed in years per second. */
    onPlay?: (speed: number) => void;
    /** The phone sheet instead of the dock. */
    sheet?: {
        expanded: boolean;
        onExpandedChange: (expanded: boolean) => void;
    };
};
/**
 * The Map date control. On desktop a dock: steps, the typed date, precision, then the optional contested note, Play and speed, the slider, Jump to and key hints.
 * With `sheet` it is the phone's bottom sheet: the stepper and round Play, and the slider once expanded.
 * The Play, Jump to and contested parts show only when their props are passed.
 */
export declare const DateDock: (props: DockProps) => import("react").JSX.Element;
export type DateDockProps = Parameters<typeof DateDock>[0];

/**
 * "Reading the map": how borders, contested claims, uncertain dates and Event types are drawn. The
 * swatches are decoration. A line and a pin take percentages of their box, so they fill it when it
 * grows with the text. `rows` lists the rows to draw, and the default is all of them but
 * "Inferred place" and "No known place". The live map lists only the marks it draws.
 */
export declare const Legend: ({ rows, }: {
    rows?: readonly LegendRow[];
}) => import("react").JSX.Element;
export type LegendProps = Parameters<typeof Legend>[0];

/**
 * One marker for Pins that overlap (PIN-06, EXP-08). It shows the number of Pins and has the
 * name "{count} Pins". With `zoom`, a press zooms in on the group and the name is
 * "{count} Pins, zoom in". `selected` draws the ring of the open Pin. `state` shows a look for the
 * component card.
 */
export declare const CountMarker: ({ count, selected, state, zoom, ...rest }: {
    count: number;
    selected?: boolean;
    state?: ControlState;
    zoom?: boolean;
} & Omit<ComponentProps<"button">, "aria-label" | "children" | "className">) => import("react").JSX.Element;
/** The text of the ocean group, and the start of its name. The list finds the group by it. */
declare const OCEAN_GROUP_NAME = "No known place";
/**
 * The ocean group (PIN-10): one pill, "No known place · {count}", for the Unmapped pins on the Map
 * date. The name is "No known place · {count} Pins", or "· 1 Pin". With `onClick` it is a button
 * with the five looks of the board. With none it is a `span` that has no hover, focus or pressed
 * look, so no user meets a button with no action. `role="img"` gives that `span` its name.
 */
export declare const OceanGroup: ({ count, onClick, selected, state, }: {
    count: number;
    onClick?: () => void;
    selected?: boolean;
    state?: ControlState;
}) => import("react").JSX.Element;
export type CountMarkerProps = Parameters<typeof CountMarker>[0];
export type OceanGroupProps = Parameters<typeof OceanGroup>[0];

/** The heading of the list, and the name of its frame. */
declare const OCEAN_LABEL = "Pins with no known place";
/** The selector of the ocean group, for the focus and for the place of the list. */
declare const GROUP_SELECTOR = "button[aria-label^=\"No known place\"]";
/** The selector of the "Give a place" link of a row, for the focus. */
declare const giveSelector: (id: string) => string;
/** The selector of Close of the list, for the focus. */
declare const CLOSE_SELECTOR = "[aria-label=\"Pins with no known place\"] button[aria-label=\"Close\"]";
/**
 * The list of the Unmapped pins that the ocean group counts (PIN-10). `floating` is the popup of a
 * desktop, which `PlacedAt` places; `inline` fills the Map date sheet of a phone, with its note.
 * `locked` draws the names and "Give a place" as plain text while a Pin form is open.
 */
export declare const OceanList: ({ form, locked, onClose, rows, }: {
    form?: "floating" | "inline";
    locked?: boolean;
    onClose?: () => void;
    rows: OceanRow[];
}) => import("react").JSX.Element;
export type OceanListProps = Parameters<typeof OceanList>[0];

/**
 * The Pins of one Place, spread around it (PIN-06). Each Pin is a 44px target with its Event glyph.
 * Lines join the Pins of ring 1 to the Place; a fan of more than one ring also draws each ring.
 * A clear disc out past the outer ring keeps the fan open while the pointer crosses the gaps.
 * `children` is the count marker at the Place. `looks` shows a look on a Pin, for the boards.
 */
export declare const PinFan: ({ children, looks, onOpen, pins, }: {
    children?: ReactNode;
    looks?: Partial<Record<string, ControlState>>;
    /** A click on a Pin, with its id. */
    onOpen?: (id: string) => void;
    pins: FanPin[];
}) => import("react").JSX.Element;
export type PinFanProps = Parameters<typeof PinFan>[0];

/** The Pin that gave an inferred Place: what its name needs. */
type Giver = Pick<ListedPin, 'date1' | 'date2' | 'eventType' | 'qualifier'>;
/** The first three lines of a Pin: the event type, the reading of its date and the date as recorded. The ocean list shares them. */
declare const PinLines: ({ event, reading, recorded, }: {
    event: EventType;
    reading: string;
    recorded: string;
}) => import("react").JSX.Element;
/**
 * One Pin of the Person panel (EXP-05). With no `reason` the content is one button that runs
 * `onSelect`. With a `reason` the Pin is not on the map, so the content is plain text with no hover.
 * `onEdit` adds an "Edit" link beside the content. Each handler gets the Pin. `giver` is the Pin that
 * gave the Place of an inferred Place (PIN-10). A row with an inferred Place or with no Place shows
 * no chain (PIN-05).
 */
export declare const PinRow: ({ giver, onEdit, onSelect, pin, reason, state, }: {
    giver?: Giver;
    onEdit?: (pin: RowPin) => void;
    onSelect?: (pin: RowPin) => void;
    pin: RowPin;
    reason?: OffMapReason;
    state?: ControlState;
}) => import("react").JSX.Element;
export type PinRowProps = Parameters<typeof PinRow>[0];

/**
 * The Pin rows of one Person, in the order given (EXP-05). Each row gets its reason from
 * `offMapReasonOf`, with `years` as the Event window of the map. The phone sheet shows the same list.
 */
declare const PinList: ({ onEdit, onSelect, pins, unmapped, years, }: {
    onEdit?: (pin: RowPin) => void;
    onSelect: (pin: RowPin) => void;
    pins: ListedPin[];
    unmapped: UnmappedPin[];
    years: number;
}) => import("react").JSX.Element[];
/**
 * The modal sheet of a phone for one Person (EXP-05, NFR-05): the same rows as the panel, with no
 * "Edit". The title is the name, or "Person" while there is none. The subtitle is the life dates.
 * The caller keeps the sheet mounted, so `Modal` returns the focus when `open` turns false.
 */
export declare const PersonSheet: ({ onClose, onSelect, open, view, years, }: {
    onClose: () => void;
    onSelect: (pin: RowPin) => void;
    open: boolean;
    view: PersonPanelView;
    years: number;
}) => import("react").JSX.Element;
/** The name of the panel. `focusPanel` finds the panel by it. */
declare const PERSON_PANEL_LABEL = "Person panel";
/**
 * The left panel of the map for one Person: the name, the life dates and Close, over the list of
 * Pins that scrolls (EXP-05). `view` sets the state: loading, failed, loaded or unknown. In each
 * state, Esc with the focus in the panel calls `onClose`. The panel keeps the Esc from the
 * document, so an open Pin popup stays open.
 */
export declare const PersonPanel: ({ onClose, onEdit, onSelect, view, years, }: {
    onClose: () => void;
    onEdit?: (pin: RowPin) => void;
    onSelect: (pin: RowPin) => void;
    view: PersonPanelView;
    years: number;
}) => import("react").JSX.Element;
export type PersonPanelProps = Parameters<typeof PersonPanel>[0];
export type PersonSheetProps = Parameters<typeof PersonSheet>[0];

/** Each Event type's path, copied from design/source/kse-*.svg (design/topics/map.md › Event glyphs). A test keeps them in step. */
declare const EVENT_PATHS: {
    readonly baptism: "M2.5 16.18V12.8Q2.5 10.49 3.77 9.15Q5.04 7.81 7.26 7.81Q8.84 7.81 9.91 8.47Q10.97 9.12 11.78 10.07Q12.59 11.02 13.31 11.99Q14.03 12.96 14.89 13.61Q15.75 14.26 16.96 14.26Q18.13 14.26 18.79 13.45Q19.44 12.64 19.44 11.2V7.82H21.5V11.2Q21.5 13.56 20.3 14.87Q19.09 16.19 16.96 16.19Q15.33 16.19 14.23 15.53Q13.12 14.88 12.31 13.91Q11.5 12.94 10.78 11.99Q10.05 11.04 9.24 10.39Q8.43 9.74 7.26 9.74Q6 9.74 5.28 10.55Q4.56 11.36 4.56 12.8V16.18Z";
    readonly birth: "M17.38 21.8 13.66 16.61Q13.37 16.2 13.08 15.75Q12.8 15.3 12.51 14.77Q12.23 14.24 11.96 13.68L13.03 12.95Q13.48 13.36 13.89 13.78Q14.3 14.2 14.66 14.62Q15.02 15.04 15.3 15.45L19.02 20.63ZM6.66 21.8 5.01 20.63 8.73 15.45Q9.02 15.04 9.38 14.61Q9.73 14.19 10.14 13.77Q10.56 13.36 11 12.95L12.08 13.68Q11.8 14.24 11.52 14.77Q11.24 15.3 10.95 15.75Q10.67 16.2 10.38 16.61ZM11.26 13.1Q10.65 12.99 10.07 12.88Q9.48 12.77 8.95 12.62Q8.42 12.46 7.97 12.3L2 10.13L2.69 8.23L8.66 10.4Q9.14 10.56 9.63 10.79Q10.12 11.01 10.65 11.29Q11.18 11.57 11.69 11.9ZM12 13.8Q11.55 13.8 11.24 13.49Q10.92 13.17 10.92 12.73Q10.92 12.24 11.24 11.95Q11.55 11.65 12 11.65Q12.48 11.65 12.78 11.95Q13.08 12.24 13.08 12.73Q13.08 13.17 12.78 13.49Q12.48 13.8 12 13.8ZM11.36 11.92Q11.18 10.99 11.09 10.18Q11 9.36 11 8.6V2.2H13V8.6Q13 9.33 12.92 10.16Q12.85 10.99 12.64 11.92ZM12.74 13.1 12.31 11.9Q12.83 11.57 13.35 11.29Q13.88 11.01 14.38 10.79Q14.89 10.56 15.34 10.4L21.31 8.23L22 10.13L16.03 12.3Q15.58 12.46 15.05 12.62Q14.52 12.77 13.95 12.88Q13.38 12.99 12.74 13.1Z";
    readonly burial: "M9 2 L15 2 L18 7.40 L15.36 22 L8.64 22 L6 7.40 Z";
    readonly death: "M11.01 22V8.64H7.31V6.87H11.01V2H12.99V6.87H16.69V8.64H12.99V22Z";
    readonly divorce: "M4.05 21.86 17.69 2.14H19.95L6.31 21.86ZM15.98 22Q14.21 22 13.17 21.01Q12.13 20.03 12.13 18.35V16.59Q12.11 14.92 13.16 13.93Q14.21 12.95 15.98 12.95Q17.76 12.95 18.8 13.93Q19.84 14.92 19.84 16.59V18.35Q19.84 20.03 18.8 21.01Q17.76 22 15.98 22ZM15.99 20Q16.73 20 17.17 19.56Q17.61 19.12 17.61 18.35V16.59Q17.61 15.82 17.17 15.37Q16.73 14.92 15.96 14.92Q15.24 14.92 14.8 15.37Q14.36 15.82 14.35 16.59V18.35Q14.33 19.12 14.78 19.56Q15.22 20 15.99 20ZM7.99 11.05Q6.21 11.05 5.17 10.07Q4.13 9.08 4.16 7.41V5.65Q4.13 3.97 5.18 2.99Q6.22 2 7.99 2Q9.77 2 10.81 2.99Q11.85 3.97 11.87 5.65V7.41Q11.87 9.08 10.83 10.07Q9.79 11.05 7.99 11.05ZM8.01 9.08Q8.76 9.08 9.2 8.63Q9.64 8.18 9.65 7.41V5.65Q9.65 4.87 9.21 4.42Q8.77 3.97 8.02 3.97Q7.28 3.97 6.84 4.42Q6.4 4.87 6.39 5.65V7.41Q6.39 8.18 6.82 8.63Q7.26 9.08 8.01 9.08Z";
    readonly land: "M5 5H19V19H5ZM7 7V17H17V7Z";
    readonly marriage: "M6.84 18.64Q4.63 18.64 3.31 17.24Q2 15.84 2 13.44V10.56Q2 8.16 3.38 6.76Q4.76 5.36 7.07 5.36Q9.03 5.36 10.27 6.44Q11.5 7.53 12.16 9.38H12.27Q12.51 8.49 13.12 7.57Q13.73 6.65 14.75 6Q15.77 5.36 17.16 5.36Q19.37 5.36 20.69 6.76Q22 8.16 22 10.56V13.44Q22 15.84 20.63 17.24Q19.26 18.64 16.93 18.64Q14.97 18.64 13.78 17.56Q12.6 16.47 11.95 14.62H11.83Q11.59 15.47 10.94 16.41Q10.29 17.35 9.28 18Q8.26 18.64 6.84 18.64ZM7.19 16.75Q8.12 16.75 8.82 16.37Q9.52 15.99 10.01 15.37Q10.5 14.76 10.81 14.06Q11.13 13.36 11.25 12.7L10.08 9.67Q9.07 7.25 7.19 7.25Q5.85 7.25 5.01 8.15Q4.18 9.06 4.18 10.56V13.44Q4.18 14.94 5.01 15.85Q5.85 16.75 7.19 16.75ZM16.81 16.75Q18.17 16.75 19 15.85Q19.82 14.94 19.82 13.44V10.56Q19.82 9.06 19 8.15Q18.17 7.25 16.81 7.25Q15.9 7.25 15.19 7.63Q14.48 8.01 13.99 8.63Q13.5 9.24 13.19 9.94Q12.87 10.64 12.75 11.3L13.92 14.33Q14.41 15.52 15.14 16.13Q15.88 16.75 16.81 16.75Z";
    readonly occupation: "M4 20.37 12 4.63 20 20.37Z";
    readonly other: "M12 19Q8.97 19 6.98 17.02Q5 15.03 5 12Q5 8.91 6.98 6.95Q8.97 5 12 5Q15.09 5 17.05 6.95Q19 8.91 19 12Q19 15.03 17.05 17.02Q15.09 19 12 19Z";
    readonly residence: "M6 18V6H18V18Z";
};
/** The order Event types are listed in, everywhere. */
declare const EVENT_ORDER: EventType[];
/** The name of an Event type, as the UI writes it: "Residence". */
declare const eventLabel: (event: EventType) => string;
/** The name of a Pin: its event type and the reading of its date, as "Birth, about 1850". */
declare const fanPinName: ({ event, reading, }: {
    event: EventType;
    reading: string;
}) => string;
/** An Event type's glyph, 1em square in `--pin`. Decorative: the Event's name sits beside it. */
export declare const EventGlyph: ({ event }: {
    event: EventType;
}) => import("react").JSX.Element;
export type EventGlyphProps = Parameters<typeof EventGlyph>[0];

/** The map's side panel: a tabs head and a body that scrolls. The body ends with the `end` node. */
export declare const Panel: ({ bodyId, children, end, gap, label, onSelect, selected, tabs, }: {
    /** The id the tabs' `controls` point to. */
    bodyId?: string;
    children: ReactNode;
    /** The legend, or "Clear filters". It sits at the end of the body, after the children. */
    end?: ReactNode;
    /** Space between the body's groups, as the tab draws it. */
    gap?: "l" | "m";
    label: string;
    onSelect?: (value: string) => void;
    selected: string;
    tabs: Tab[];
}) => import("react").JSX.Element;
export type PanelProps = Parameters<typeof Panel>[0];

type LayerRow = {
    checked: boolean;
    description?: ReactNode;
    disabled?: boolean;
    id: string;
    label: string;
    onChange: (checked: boolean) => void;
    /** `m` is the 44 row Basemap and Pins draw; Boundaries draws 48. */
    size?: ComponentProps<typeof CheckboxField>['size'];
};
/** A heading and checkbox rows, named by the heading. */
export declare const LayerGroup: ({ end, heading, rows, }: {
    /** Drawn after the rows, inside the group. */
    end?: ReactNode;
    heading: string;
    rows: LayerRow[];
}) => import("react").JSX.Element;
export type LayerGroupProps = Parameters<typeof LayerGroup>[0];

declare const WINDOWS: readonly [0, 1, 5, 10, 25];
/** The years before and after a point event in which its Pin shows. */
export declare const EventWindowField: ({ onChange, value, }: {
    onChange: (value: (typeof WINDOWS)[number]) => void;
    value: (typeof WINDOWS)[number];
}) => import("react").JSX.Element;
export type EventWindowFieldProps = Parameters<typeof EventWindowField>[0];

type BranchPersonProps = {
    /** The Persons of the second field. */
    branchPeople: Choice[];
    branchPerson: string;
    /** The label of the second field, such as "Ancestors of". */
    branchPersonLabel: string;
    onBranchPersonChange: (value: string) => void;
};
type BranchProps = {
    branch: string;
    /** True while the Persons or the parent links load or after one failed to load. */
    branchDisabled?: boolean;
    branches: Choice[];
    onBranchChange: (value: string) => void;
};
type Choice = {
    label: string;
    value: string;
};
type EventProps = {
    /** The chosen Event types. */
    events: string[];
    eventTypes: ChipOption[];
    onEventToggle: (value: string) => void;
};
/** A field that shows when the caller gives all of its props. With none, the field is absent. */
type Optional<Props> = {
    [Key in keyof Props]?: never;
} | Props;
type PersonProps = {
    onPersonChange: (value: string) => void;
    people: Choice[];
    person: string;
    /** True while the Persons load or after they failed to load. */
    personDisabled?: boolean;
};
type SurnameProps = {
    onSurnamesChange: (values: string[]) => void;
    /** A line under Surname, such as what the field matches. */
    surnameHelper?: string;
    surnames: string[];
    /** True while the Persons load or after they failed to load. */
    surnamesDisabled?: boolean;
};
/**
 * The Filters tab, in order: Person, Surname, Event type, Branch and the second Person field of
 * Branch. The caller holds every value. A field shows only when the caller gives its props (M3.3.4
 * gives the Event type field only).
 */
export declare const FilterFields: (props: Optional<BranchPersonProps> & Optional<BranchProps> & Optional<EventProps> & Optional<PersonProps> & Optional<SurnameProps>) => import("react").JSX.Element;
/** The Panel's `end` node on the Filters tab: a button at the left of the body's end. */
declare const ClearFilters: ({ onClear }: {
    onClear: () => void;
}) => import("react").JSX.Element;
export type FilterFieldsProps = Parameters<typeof FilterFields>[0];

/** Every source as layer, source, licence and date checked: a table in the centred Dialog, a list in the sheet. */
export declare const SourcesList: ({ sources }: {
    sources: Source[];
}) => import("react").JSX.Element;
declare const SourcesDialog: ({ onClose, open, sources, }: {
    onClose: () => void;
    open: boolean;
    sources: Source[];
}) => import("react").JSX.Element;
export type SourcesListProps = Parameters<typeof SourcesList>[0];

/** The sources of everything currently drawn. */
declare const sourcesOnScreen: (sources: Source[], showPolities: boolean) => Source[];
/**
 * The credits line. `collapsible` keeps it to one line: a "Credits" button opens the
 * attribution text in a card above the line. A second press, a press outside or Esc closes it.
 * Without it the text shows in full: the `Credits · full text` state of the design system. `defaultOpen` opens the card at the first render:
 * a design board shows the open state with it, and the app does not set it.
 */
export declare const Credits: ({ collapsible, defaultOpen, onOpenAttributions, showPolities, sources, }: {
    collapsible?: boolean;
    defaultOpen?: boolean;
    onOpenAttributions: () => void;
    showPolities: boolean;
    sources: Source[];
}) => import("react").JSX.Element;
export type CreditsProps = Parameters<typeof Credits>[0];

/** A problem or note about one part of the screen. An error is announced at once; the rest politely. */
export declare const Alert: ({ aside, children, title, tone, }: {
    /** A note at the right of the title line. */
    aside?: ReactNode;
    children: ReactNode;
    title?: string;
    tone: FilledIconName;
}) => import("react").JSX.Element;
export type AlertProps = Parameters<typeof Alert>[0];

/**
 * The result of an action. A success toast asks to be removed after 4 seconds; an error or info toast stays
 * until Esc, its action, or the owner calls `onDismiss`. The owner removes the toast.
 */
export declare const Toast: ({ action, children, onAction, onDismiss, placed, tone, }: {
    action?: string;
    children: string;
    onAction?: () => void;
    onDismiss?: () => void;
    /** Fix it at its phone position, above the date sheet. */
    placed?: boolean;
    tone: "error" | "info" | "success";
}) => import("react").JSX.Element;
export type ToastProps = Parameters<typeof Toast>[0];

/** A problem with the app that doesn't stop the map, with one action. */
export declare const Banner: ({ action, children, icon, onAction, placed, }: {
    action: string;
    children: string;
    icon: IconName;
    onAction?: () => void;
    /** Fix it at its phone position, under the search bar. */
    placed?: boolean;
}) => import("react").JSX.Element;
export type BannerProps = Parameters<typeof Banner>[0];

/** The error box of one control; the control points at it with `aria-describedby={id}`. */
export declare const Callout: ({ children, className, id, }: {
    children: ReactNode;
    className?: string;
    id: string;
}) => import("react").JSX.Element;
/** The caller sets `bottom` and `left` on `className`. */
declare const CalloutPointer: ({ className }: {
    className?: string;
}) => import("react").JSX.Element;
export type CalloutProps = Parameters<typeof Callout>[0];

/** With an `href` the action is a link. */
type Action = {
    href?: string;
    label: string;
    onClick?: () => void;
};
/**
 * Says what is going on in one line and offers at most two ways out. It never takes focus.
 * With `progress` (0 to 100) it is the loading form and announces politely.
 */
export declare const NoticeCard: ({ actions, children, icon, onClose, phone, progress, size, title, }: {
    /** Up to two buttons; the first is primary. */
    actions?: [Action, Action] | [Action];
    /** The one line. */
    children: ReactNode;
    icon?: IconName;
    /** With it, a Close icon button ends the head row. It takes no focus until the user presses it. */
    onClose?: () => void;
    /** The phone sample of its component card: 360 wide with 44 buttons. */
    phone?: boolean;
    progress?: number;
    /** `large`: the icon on top, an H3 title, 360 wide as the plain card. */
    size?: "large";
    title: string;
}) => import("react").JSX.Element;
export type NoticeCardProps = Parameters<typeof NoticeCard>[0];

/** How much is done, 0 to 100. Determinate only; `labelledBy` is the id of the text that names it. */
export declare const ProgressBar: ({ labelledBy, value, }: {
    labelledBy: string;
    value: number;
}) => import("react").JSX.Element;
export type ProgressBarProps = Parameters<typeof ProgressBar>[0];

/**
 * A grey bar, 20px high, that stands where text will be. Its width is a step: `xs`, `s`, `m` or
 * `l`. A loading state uses it. A screen reader skips it (`aria-hidden`), because the part that
 * holds it sets `aria-busy`.
 */
export declare const LoadingBar: ({ width }: {
    width: "l" | "m" | "s" | "xs";
}) => import("react").JSX.Element;
export type LoadingBarProps = Parameters<typeof LoadingBar>[0];

type Width = ComponentProps<typeof LoadingBar>['width'];
/**
 * A field that is still loading: its label over one bar, or over two bars for a text area. Two bars
 * are as high as a text area of two rows (64px). One bar is as high as a field (40px). So the form
 * does not move when the field replaces them. The form that holds it sets `aria-busy`, so a screen
 * reader skips the bars.
 */
export declare const LoadingField: ({ label, widths, }: {
    label: string;
    /** The width step of each bar, top to bottom. One bar stands for an input, two for a text area. */
    widths: readonly [Width, Width] | readonly [Width];
}) => import("react").JSX.Element;
export type LoadingFieldProps = Parameters<typeof LoadingField>[0];

/** The 44 round button that opens the account Menu; `expanded` is its open look. */
export declare const Avatar: ({ expanded, initial, state, ...rest }: {
    expanded?: boolean;
    initial: string;
    state?: ControlState;
} & Omit<ComponentProps<"button">, "aria-expanded" | "aria-haspopup" | "aria-label" | "children" | "className">) => import("react").JSX.Element;
export type AvatarProps = Parameters<typeof Avatar>[0];

/** A hairline; with `label` it reads as "or" between two choices. */
export declare const Divider: ({ label }: {
    label?: string;
}) => import("react").JSX.Element;
export type DividerProps = Parameters<typeof Divider>[0];

declare const PATHS: {
    alert: import("react").JSX.Element;
    back: import("react").JSX.Element;
    chevronDown: import("react").JSX.Element;
    close: import("react").JSX.Element;
    cloudOff: import("react").JSX.Element;
    copy: import("react").JSX.Element;
    document: import("react").JSX.Element;
    done: import("react").JSX.Element;
    error: import("react").JSX.Element;
    export: import("react").JSX.Element;
    eye: import("react").JSX.Element;
    eyeOff: import("react").JSX.Element;
    fit: import("react").JSX.Element;
    forward: import("react").JSX.Element;
    info: import("react").JSX.Element;
    layers: import("react").JSX.Element;
    menu: import("react").JSX.Element;
    people: import("react").JSX.Element;
    place: import("react").JSX.Element;
    play: import("react").JSX.Element;
    search: import("react").JSX.Element;
    signOut: import("react").JSX.Element;
    spinner: import("react").JSX.Element;
    success: import("react").JSX.Element;
    warning: import("react").JSX.Element;
    zoomIn: import("react").JSX.Element;
    zoomOut: import("react").JSX.Element;
};
declare const MARKS: {
    error: string;
    info: string;
    success: string;
    warning: string;
};
/** A decorative icon (20px unless sized) in the current colour; the words beside it carry the meaning. */
export declare const Icon: ({ name, size, }: {
    name: IconName;
    size?: IconSize;
}) => import("react").JSX.Element;
/** The 20px form for alerts: a disc in the current colour with a white mark. */
declare const FilledIcon: ({ name }: {
    name: FilledIconName;
}) => import("react").JSX.Element;
export type IconProps = Parameters<typeof Icon>[0];

/** A white surface above the map; the higher the level, the more it interrupts. */
export declare const Surface: ({ children, className, level, }: {
    children: ReactNode;
    className?: string;
    level: SurfaceLevel;
}) => import("react").JSX.Element;
export type SurfaceProps = Parameters<typeof Surface>[0];

type Props = {
    /** For `as='label'`. */
    htmlFor?: string;
    /** The colour of a message; the style's own colour without it. */
    tone?: Tone;
} & ({
    as: Tag;
    variant: Heading;
} | {
    as?: Tag;
    variant: Other;
}) & Omit<ComponentProps<'span'>, 'className' | 'ref'>;
type Tag = 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'label' | 'p' | 'span';
/** Text in one style of the type scale. A heading needs `as`; `tone` colours a message. */
export declare const Text: ({ as, tone, variant, ...rest }: Props) => import("react").JSX.Element;
export type TextProps = Parameters<typeof Text>[0];

/**
 * The icon and "KinScape" in Bricolage 700; `iconOnly` drops the name and names the icon instead.
 * Beside the name the icon is decoration. It is not a link. `app/icon0.svg` clips its own corner.
 */
export declare const Wordmark: ({ iconOnly, size, }: {
    iconOnly?: boolean;
    size?: WordmarkSize;
}) => import("react").JSX.Element;
export type WordmarkProps = Parameters<typeof Wordmark>[0];

/** The 44px link back to the page above, with the back icon. It renders the `LinkContext` link. */
export declare const BackLink: ({ href, label, state, }: {
    href: string;
    label: string;
    state?: ControlState;
}) => import("react").JSX.Element;
/**
 * The bar at the top of a page: the Wordmark, a divider, the back link and the Avatar at the right.
 * The page passes the Avatar in and decides what it opens. A phone shows the icon-only Wordmark.
 */
export declare const PageHeader: ({ avatar, backHref, backLabel, }: {
    avatar?: ReactNode;
    backHref: string;
    backLabel: string;
}) => import("react").JSX.Element;
export type PageHeaderProps = Parameters<typeof PageHeader>[0];
export type BackLinkProps = Parameters<typeof BackLink>[0];

/** One row: an icon and a label, with a second line if `detail` is set. A look when `state` is. */
declare const MenuItem: ({ entry, onSelect, state, }: {
    entry: MenuEntry;
    onSelect?: (id: string) => void;
    state?: ControlState;
}) => import("react").JSX.Element;
type MenuPanelArgs = {
    email: string;
    /** A line under the items. No line is drawn when unset. */
    footer?: string;
    groups: MenuEntry[][];
    /** The item drawn hovered. */
    hovered?: string;
    /** Only drawn: out of the tab order and the accessibility tree. */
    inert?: boolean;
    menuRef?: Ref<HTMLDivElement>;
    onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
    onSelect?: (id: string) => void;
};
/** The account Menu's card: who is signed in, the item groups split by dividers, and a footer line. */
export declare const MenuPanel: ({ email, footer, groups, hovered, inert, menuRef, onKeyDown, onSelect, }: MenuPanelArgs) => import("react").JSX.Element;
type AccountMenuProps = Pick<MenuPanelArgs, 'email' | 'footer' | 'groups'> & {
    /**
     * `phone`: the card hangs from the nearest positioned ancestor (the search
     * pill), not from the Avatar. With no positioned ancestor it hangs from the page.
     */
    form?: 'phone';
    initial: string;
    /** Called after the menu has closed and the Avatar has focus. */
    onSelect: (id: string) => void;
};
/** The Avatar and its Menu, 8 below it and right-aligned. */
export declare const Menu: ({ form, initial, onSelect, ...panel }: AccountMenuProps) => import("react").JSX.Element;
export type MenuProps = Parameters<typeof Menu>[0];
export type MenuPanelProps = Parameters<typeof MenuPanel>[0];

/** What Copy chain copies: a line per level, smallest first, as `Colony: Cape Colony (Was … until 1880)`. */
declare const chainText: (chain: ChainLevel[]) => string;
type PopupArgs = {
    chain: ChainLevel[];
    coordinates: string;
    /** A floating popup on a desktop; a sheet region on a phone. */
    form: 'floating' | 'sheet';
    /** Called by Close and by Esc inside the popup. */
    onClose?: () => void;
    /** Called with whether the chain reached the clipboard; the caller shows the Toast. */
    onCopied?: (ok: boolean) => void;
    pins: PopupPin[];
    place: string;
    year: number;
};
/** "What was this spot part of on the map date?": the Jurisdiction chain and the pins there. */
export declare const Popup: ({ chain, coordinates, form, onClose, onCopied, pins, place, year, }: PopupArgs) => import("react").JSX.Element;
/**
 * The floating Popup at a map point, in pixels from the corner of the overlay area:
 * left of the point, with its pointer on the right edge.
 */
export declare const PlacedPopup: ({ x, y, ...rest }: {
    x: number;
    y: number;
} & Omit<Parameters<typeof Popup>[0], "form">) => import("react").JSX.Element;
/** The caller sets `bottom` and `left` on `className`. */
declare const PopupPointer: ({ className }: {
    className?: string;
}) => import("react").JSX.Element;
export type PopupProps = Parameters<typeof Popup>[0];
export type PlacedPopupProps = Parameters<typeof PlacedPopup>[0];

type PinPopupArgs = {
    /** The address as recorded; the loaded state shows it, and an empty one reads as no address. */
    address?: string;
    /** The jurisdiction rows, after the address box in each form. The failed state draws none. */
    chain?: ReactNode;
    /** The Event type of the Pin. */
    event: EventType;
    /** A floating popup on a desktop; a sheet region on a phone; `inline` fills the details of the date sheet. */
    form?: 'floating' | 'inline' | 'sheet';
    /**
     * The Place is inferred from another Pin (PIN-10): the loaded state draws "Place inferred from
     * {from}" in place of the Place line, and no chain. `onGive` adds "Give a place" to the floating popup.
     * With no `from` (the Pins do not hold the Pin that gave the Place), the popup draws no line.
     */
    inferred?: {
        from?: string;
        onGive?: () => void;
    };
    /** The Person's name; the loaded state shows it. */
    name?: string;
    /** "Add a pin here" in the floating popup calls it. */
    onAddHere?: () => void;
    /** Called by Close and by Esc inside the floating popup. */
    onClose?: () => void;
    /** "Edit" in the floating popup calls it. */
    onEdit?: () => void;
    /** The name in the floating and inline forms is a link that calls it: the Person panel or sheet opens (EXP-05). */
    onName?: () => void;
    /** Called by "Try again" in the failed state. */
    onRetry?: () => void;
    /** The Place line, between the dates and the address box. Only the loaded state draws it. */
    place?: PinPlace;
    /** The reading of the date, such as "From 1890 to 1905". */
    reading: string;
    /** The date as recorded, such as "FROM 1890 TO 1905". */
    recorded: string;
    /** Loading and failed show the event type and both date lines only. */
    state: PinPopupState;
};
/** The top row of a popup: its header column and Close, 8px up and right. `ClickPopup` shares it. */
declare const PopupTop: ({ children, onClose, }: {
    children: ReactNode;
} & Pick<PinPopupArgs, "onClose">) => import("react").JSX.Element;
/** Closes a popup on an Esc that starts inside it. */
declare const escCloses: (onClose?: () => void) => (press: KeyboardEvent<HTMLElement>) => void;
/** The frame of a floating popup: the surface, the pointer and Esc. `ClickPopup` shares it. */
declare const Floating: ({ children, label, loading, onClose, pointer, }: {
    children: ReactNode;
    /** The dialog name. */
    label: string;
    loading?: boolean;
    /** The edge of the pointer: the popup on the left of its point has it on the right edge. `none` leaves the pointer to `PlacedAt`. */
    pointer?: "left" | "none" | "right";
} & Pick<PinPopupArgs, "onClose">) => import("react").JSX.Element;
/** The note of a phone sheet. `foot` pushes it to the end of the date sheet. */
declare const PhoneNote: ({ foot }: {
    foot?: boolean;
}) => import("react").JSX.Element;
/** The popup of a Pin (PIN-02): the Person, the event type, both date lines and the address. */
export declare const PinPopup: ({ event, form, name, onAddHere, onClose, onEdit, onName, onRetry, state, ...content }: PinPopupArgs) => import("react").JSX.Element;
/** The floating popup at a map point, in pixels from the corner of the overlay area. */
export declare const PlacedPinPopup: ({ x, y, ...rest }: {
    x: number;
    y: number;
} & Omit<PinPopupArgs, "form">) => import("react").JSX.Element;
export type PinPopupProps = Parameters<typeof PinPopup>[0];
export type PlacedPinPopupProps = Parameters<typeof PlacedPinPopup>[0];

/** "latitude, longitude" in decimal degrees with 6 decimals, latitude first. */
declare const pointText: ({ latitude, longitude }: ClickPoint) => string;
/**
 * The popup of a click on empty map (PIN-01), at a map point in pixels from the corner of the
 * overlay area, with the point drawn as a dot. "Add a pin here" calls `onAdd` with the point.
 */
export declare const ClickPopup: ({ chain, onAdd, onClose, point, x, y, }: {
    /** The jurisdiction rows, after the coordinates and before the hint. With none, the popup draws no node. */
    chain?: ReactNode;
    /** Called by "Add a pin here" with the point. */
    onAdd: (point: ClickPoint) => void;
    /** Called by Close and by Esc inside the popup. */
    onClose?: () => void;
    point: ClickPoint;
    x: number;
    y: number;
}) => import("react").JSX.Element;
export type ClickPopupProps = Parameters<typeof ClickPopup>[0];

/**
 * The Polities that hold a point on the Map date, one name per row. An empty list says that no
 * boundary is known. A row with a `type`, `days` or both shows them on one small line under its
 * name, with no gap, joined by " · ". `'loading'` shows a
 * `LoadingBar` where the rows will be.
 */
export declare const ChainRows: ({ rows, }: {
    rows: "loading" | readonly {
        days?: string;
        name: string;
        type?: string;
    }[];
}) => import("react").JSX.Element;
export type ChainRowsProps = Parameters<typeof ChainRows>[0];

/**
 * One Place in a picker. It shows the name, an optional "also {name}" note and a second line. The
 * whole row is one button that picks the Place. It has the states of `PickerRow`.
 */
export declare const PlaceRow: ({ also, line, name, state, ...rest }: {
    /** The name of the Place on the map date, when it differs from the name that matched. */
    also?: string;
    /** The second line, such as the precision and the innermost Polity. */
    line: string;
    name: string;
    state?: ControlState;
} & Omit<ComponentProps<"button">, "children" | "className" | "type">) => import("react").JSX.Element;
export type PlaceRowProps = Parameters<typeof PlaceRow>[0];

/** The id of the option of a row: the list's `id`, a hyphen and the row's id. */
declare const optionId: (list: string, rowId: string) => string;
type OnPick = (row: ResultRow) => void;
/**
 * The results of a search (EXP-04): a listbox of groups. Each group has a heading, its rows and an
 * optional "more" line. The list leaves out a group with no rows. With no rows in any group, the
 * list holds only the `empty` line. A caller gives each row as data, and `activeId` is the option
 * id of the row with the active look. The caller sets the width and the place. A `footer` follows
 * the listbox on the same surface, outside it, and shows only while a row shows.
 */
export declare const SearchResults: ({ activeId, empty, footer, groups, id, label, onPick, }: {
    /** The option id (`optionId`) of the active row. */
    activeId?: string;
    /** The line that shows when no group has a row. */
    empty: string;
    /** A line under the rows, such as a credit. The arrow keys skip it. */
    footer?: ReactNode;
    groups: ResultGroup[];
    id: string;
    label: string;
    onPick: OnPick;
}) => import("react").JSX.Element;
export type SearchResultsProps = Parameters<typeof SearchResults>[0];

/**
 * The credit line that ends a list of address matches (NFR-08). It sits outside the listbox, so the
 * arrow keys skip it, and its link takes Tab focus. It wraps and never truncates.
 */
export declare const LookupCredit: ({ href, }: {
    /** The page that "OpenStreetMap" links to. */
    href?: string;
}) => import("react").JSX.Element;
export type LookupCreditProps = Parameters<typeof LookupCredit>[0];

/** The phone's non-modal date sheet: the map stays usable behind it. Collapsed or expanded; the grabber toggles it. */
export declare const BottomSheet: ({ children, expanded, onExpandedChange, }: {
    children: ReactNode;
    expanded: boolean;
    onExpandedChange: (expanded: boolean) => void;
}) => import("react").JSX.Element;
export type BottomSheetProps = Parameters<typeof BottomSheet>[0];

type ModalArgs = {
    /** Called when the scrim or Esc dismisses the modal. */
    onClose: () => void;
    open: boolean;
} & Omit<ComponentProps<'dialog'>, 'onClick' | 'onClose'>;
/**
 * A modal on a native `<dialog>`: the browser handles Esc, the inert page and focus return. If the
 * browser closes the dialog and the page still says `open`, the dialog opens again. Chrome lets a
 * page cancel an Esc only after a key press or a click, so a page that keeps its rows has no other way
 * to keep the dialog.
 */
export declare const Modal: ({ children, onClose, open, ...rest }: ModalArgs) => import("react").JSX.Element;
/** The round 44 × 44 Close button that ends every Dialog and Sheet head. */
declare const ModalClose: ({ onClick, }: {
    /** No board passes it: a board only draws the head. */
    onClick?: () => void;
}) => import("react").JSX.Element;
export type ModalProps = Parameters<typeof Modal>[0];

type DialogForm = 'centred' | 'sheet';
type DialogPanelArgs = {
    children: ReactNode;
    /** A line under the body. */
    footnote?: string;
    form: DialogForm;
    /** No board passes it: a board only draws the panel. */
    onClose?: () => void;
    subtitle?: string;
    title: string;
    titleId: string;
};
/** The Dialog as drawn: a modal Surface with a fixed head and a body that scrolls. */
export declare const DialogPanel: ({ children, footnote, form, onClose, subtitle, title, titleId, }: DialogPanelArgs) => import("react").JSX.Element;
type DialogArgs = Omit<DialogPanelArgs, 'form' | 'onClose' | 'titleId'> & {
    /** Forces a form; without it a phone gets the sheet and anything else the centred dialog. */
    form?: DialogForm;
    /**
     * Called when Esc asks the browser to close the dialog. `event.preventDefault()` keeps it open, so
     * a caller with rows to lose can ask first.
     */
    onCancel?: ComponentProps<'dialog'>['onCancel'];
    /** Called when the Close button, the scrim or Esc dismisses the dialog. */
    onClose: () => void;
    open: boolean;
};
/** A modal for a task or a long read: centred over the scrim, or a bottom sheet on a phone. */
export declare const Dialog: ({ form, onCancel, onClose, open, ...panel }: DialogArgs) => import("react").JSX.Element;
export type DialogProps = Parameters<typeof Dialog>[0];
export type DialogPanelProps = Parameters<typeof DialogPanel>[0];

type SheetHead = {
    subtitle?: string;
    tabs?: undefined;
    title: string;
} | {
    subtitle?: undefined;
    tabs: {
        /** The id of the body, which the tabs' `controls` point to. */
        bodyId?: string;
        /** The sheet's name, whichever tab is selected. */
        label: string;
        onSelect?: (value: string) => void;
        selected: string;
        tabs: Tab[];
    };
    title?: undefined;
};
type SheetPanelArgs = SheetHead & {
    children: ReactNode;
    onClose?: () => void;
    titleId: string;
};
/**
 * The handle, one of three heads (title, title and subtitle, or tabs) and the body. The handle and
 * the head stay in place, and the body scrolls. With tabs, the body is their tabpanel. A Sheet puts
 * it on a dialog.
 */
export declare const SheetPanel: ({ children, onClose, subtitle, tabs, title, titleId, }: SheetPanelArgs) => import("react").JSX.Element;
type SheetArgs = SheetHead & Pick<ComponentProps<typeof SheetPanel>, 'children'> & {
    /** Called when the Close button, the scrim or Esc dismisses the sheet. */
    onClose: () => void;
    open: boolean;
};
/** A modal bottom sheet on a native `<dialog>`. */
export declare const Sheet: ({ children, onClose, open, ...head }: SheetArgs) => import("react").JSX.Element;
export type SheetProps = Parameters<typeof Sheet>[0];
export type SheetPanelProps = Parameters<typeof SheetPanel>[0];

/**
 * The frame of a page with one centred column: a header, a main area that scrolls and an optional
 * action bar. `column` sets the width, gap and padding of the column: `list`, `detail`, `form`,
 * `notice` (a notice 120px under the header) or `phone-notice` (a notice 64px under it).
 * `actions` are the buttons of the bar.
 */
export declare const ColumnLayout: ({ actions, children, column, header, }: {
    actions?: ReactNode;
    children: ReactNode;
    column: Column;
    header: ReactNode;
}) => import("react").JSX.Element;
export type ColumnLayoutProps = Parameters<typeof ColumnLayout>[0];

/**
 * The sign-in page's two halves: `hero` left and `children` right, stacked on a phone.
 * It draws the wordmark (44 over the form, 36 over the hero on a phone) and holds no form logic.
 */
export declare const SignInLayout: ({ children, hero, }: {
    children: ReactNode;
    hero: ReactNode;
}) => import("react").JSX.Element;
export type SignInLayoutProps = Parameters<typeof SignInLayout>[0];

/** The interface declares each slot and does not map `SLOTS`: the design system reads the props from their declarations. */
interface MapLayoutSlots {
    /** The account control, on desktop. */
    account?: ReactNode;
    /** The "Add a pin" button, on desktop: 12px left of the account control. */
    action?: ReactNode;
    /** The map. */
    children?: ReactNode;
    /** The source credits, on desktop. */
    credits?: ReactNode;
    /** The date dock. */
    dock?: ReactNode;
    /** Gets the dock box, so a caller can measure its height. It is not a slot. */
    dockRef?: Ref<HTMLDivElement>;
    /** The Layers button, on a phone. */
    layers?: ReactNode;
    /** The popup area over the map. The box always renders, also with no content. */
    overlay?: ReactNode;
    /** `top` puts the overlay at the slot's top edge; otherwise it centres. */
    overlayAt?: 'top';
    /** Gets the overlay box, so a caller can measure the free map area. It is not a slot. */
    overlayRef?: Ref<HTMLDivElement>;
    /** The side panel, or the sheet on a phone. */
    panel?: ReactNode;
    /** The search bar. */
    search?: ReactNode;
    /** The zoom controls, on desktop. */
    zoom?: ReactNode;
}
/**
 * The map screen's frame: the map is `children`, and each slot is a placed box over it.
 * Desktop and phone forms switch at `breakpoint`; every edge is a `layout` token.
 * The `overlay` content centres unless `overlayAt` is `top`, which puts it at the slot's top edge.
 * The overlay box always renders, and `overlayRef` gets it. `dockRef` gets the dock box.
 */
export declare const MapLayout: ({ children, dockRef, overlayAt, overlayRef, ...slots }: MapLayoutSlots) => import("react").JSX.Element;
export type MapLayoutProps = Parameters<typeof MapLayout>[0];

export {};
