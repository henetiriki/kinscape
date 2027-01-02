/** Synthetic samples: the component cards draw them. */

import type {
  ResultGroup,
  ResultRow,
} from '#ks/app/components/overlays/types.ts';
import type {
  PolityPart,
  PolityRow,
} from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { Source } from '#ks/lib/domain/boundaries/types.ts';
import type { PersonId, PinId, PlaceId } from '#ks/lib/domain/ids/types.ts';
import type { PersonSummary } from '#ks/lib/domain/persons/types.ts';
import type { ListedPin, UnmappedPin } from '#ks/lib/domain/pins/types.ts';
import type { NameRow } from '#ks/lib/domain/places/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';
import type { Epoch } from '#ks/lib/ui/types.ts';

import sourceData from '#ks/data/sources.json' with { type: 'json' };
import { toDay } from '#ks/lib/domain/boundaries/model.mts';
import { findPeople } from '#ks/lib/domain/persons/list.mts';
import { CONTESTED_TEXT } from '#ks/lib/domain/pins/chain.mts';
import { EVENT_TYPES } from '#ks/lib/domain/pins/schemas.mts';
import { capitalised } from '#ks/lib/domain/text/capitalised.mts';

export const CHAIN = [
  { level: 'District', name: 'Kimberley' },
  {
    detail: 'Was Griqualand West until 1880',
    level: 'Colony',
    name: 'Cape Colony',
  },
];

/** The four typed, dated rows of the board `pin-popup-chain-range`: a residence Pin at Johannesburg, 1990 to 2000. */
export const CHAIN_DAYS = [
  {
    days: '1 January 1990 – 26 April 1994',
    name: 'Transvaal',
    type: 'Province',
  },
  {
    days: '27 April 1994 – 2 July 1995',
    name: 'Pretoria-Witwatersrand-Vereeniging',
    type: 'Province',
  },
  {
    days: '3 July 1995 – 31 December 2000',
    name: 'Gauteng',
    type: 'Province',
  },
  {
    days: '1 January 1990 – 31 December 2000',
    name: 'Republic of South Africa',
    type: 'Country',
  },
];

/** The typed rows of the board `pin-click-chain` and of the "names" state of the `ChainRows` card. */
export const CHAIN_NAMES = [
  { name: 'Transvaal', type: 'Province' },
  { name: 'Union of South Africa', type: 'Country' },
];

/**
 * The four rows of a residence at Bloemfontein from 1899 to 1905 (M4.5.8): the Free State alone, then
 * the two claims on one land, then the colony alone. Each contested row has the `contested` mark and its text.
 */
export const CHAIN_CONTESTED = [
  {
    days: '1 January 1899 – 23 May 1900',
    name: 'Orange Free State',
    type: 'Republic',
  },
  {
    contested: true as const,
    days: '24 May 1900 – 30 May 1902',
    name: 'Orange Free State',
    type: `Republic · ${CONTESTED_TEXT}`,
  },
  {
    contested: true as const,
    days: '24 May 1900 – 30 May 1902',
    name: 'Orange River Colony',
    type: `Colony · ${CONTESTED_TEXT}`,
  },
  {
    days: '31 May 1902 – 31 December 1905',
    name: 'Orange River Colony',
    type: 'Colony',
  },
];

/** Seven lines, so the box of a long text field's long content state scrolls. */
export const LONG_NOTES = Array.from(
  { length: 7 },
  (_, line) => `Line ${line + 1} of the notes.`
).join('\n');

/** The line under an empty or unreadable fuzzy date field, on its component card. */
export const FUZZY_DATE_HELPER =
  'For example 1850, ABT 1850 or BET 1850 AND 1855.';

/** One synthetic name of a Place, for the `PlaceNameRow` card. */
export const PLACE_NAME_ROW = {
  from: '1820',
  name: 'Port Elizabeth',
  to: '2021',
};

/** Four synthetic Persons for the `PersonField` and `PersonFieldList` cards: a maiden name, a variant and a fourth row to scroll to. */
export const PICK_PEOPLE: PersonSummary[] = [
  {
    born: '1861',
    bornReading: 'In 1861',
    deceased: false,
    died: '1932',
    diedReading: 'In 1932',
    givenNames: 'Person',
    id: 'p1',
    maidenName: '',
    surname: 'Example',
    variants: [],
  },
  {
    born: '1865',
    bornReading: 'In 1865',
    deceased: false,
    died: 'bef. 1940',
    diedReading: 'Before 1940',
    givenNames: 'Anna',
    id: 'p2',
    maidenName: 'Sample',
    surname: 'Example',
    variants: [],
  },
  {
    born: 'abt. 1840',
    bornReading: 'About 1840',
    deceased: true,
    died: '',
    diedReading: '',
    givenNames: 'Johan',
    id: 'p3',
    maidenName: '',
    surname: 'Example',
    variants: ['Exemple'],
  },
  {
    born: '1870',
    bornReading: 'In 1870',
    deceased: false,
    died: '1944',
    diedReading: 'In 1944',
    givenNames: 'Piet',
    id: 'p4',
    maidenName: '',
    surname: 'Example',
    variants: [],
  },
];

/** The rows that `PersonField` builds for `query` from `PICK_PEOPLE`: sorted by name, each with the variant that matched. The first `count` of them. */
export const personRows = (query: string, count = Infinity) =>
  findPeople(PICK_PEOPLE, query)
    .slice(0, count)
    .map(({ match, person }) => ({ person, variant: match.variant }));

/** A Person row of a results list: a deceased Person with readings for both dates. */
export const personResult = (
  id: string,
  givenNames: string,
  surname: string,
  born: string,
  died: string,
  more: Partial<ResultPerson> = {}
): ResultRow => ({
  id,
  kind: 'person',
  props: {
    born,
    bornReading: `In ${born}`,
    deceased: true,
    died,
    diedReading: `In ${died}`,
    givenNames,
    surname,
    ...more,
  },
});

type ResultPerson = Extract<ResultRow, { kind: 'person' }>['props'];

/** The Places that "Ross" finds on the `SearchResults` and `SearchBar` cards. Synthetic. */
const ROSS_PLACES: ResultRow[] = [
  {
    id: 'place-1',
    kind: 'place',
    props: { line: 'Farm · Cape Colony', name: 'Rossfontein' },
  },
  {
    id: 'place-2',
    kind: 'place',
    props: { line: 'Hill · Natal', name: 'Rosskop' },
  },
];

/** The "Ross" results: People, a "more" line, then Places. */
export const ROSS_RESULTS: ResultGroup[] = [
  {
    heading: 'People',
    id: 'people',
    more: '3 more: type more letters',
    rows: [
      personResult('p1', 'Maria', 'Rossouw', '1871', '1944'),
      personResult('p2', 'Hester', 'Botha', '1862', '1931', {
        maidenName: 'Rossouw',
      }),
      personResult('p3', 'Johannes', 'Rossau', '1838', '1899', {
        matchedVariant: 'Rossouw',
      }),
    ],
  },
  { heading: 'Places', id: 'places', rows: ROSS_PLACES },
];

/** The "Ross" results of the board `map-phone-search`: five People, a "more" line, then the two Places of `ROSS_PLACES`. */
export const PHONE_ROSS_RESULTS: ResultGroup[] = [
  {
    heading: 'People',
    id: 'people',
    more: '3 more: type more letters',
    rows: [
      personResult('p1', 'Hester', 'Botha', '1862', '1931', {
        maidenName: 'Rossouw',
      }),
      personResult('p2', 'Johannes', 'Rossau', '1838', '1899', {
        matchedVariant: 'Rossouw',
      }),
      personResult('p3', 'Maria', 'Rossouw', '1871', '1944'),
      personResult('p4', 'Pieter', 'Rossouw', '1850', '1901'),
      personResult('p5', 'Sarel', 'Rossouw', '1879', '1948'),
    ],
  },
  { heading: 'Places', id: 'places', rows: ROSS_PLACES },
];

/** A Place that matched on an older name: the row adds the name on the Map date. */
export const OTHER_NAME_RESULTS: ResultGroup[] = [
  {
    heading: 'Places',
    id: 'places',
    rows: [
      {
        id: 'place-3',
        kind: 'place',
        props: {
          also: 'Port Elizabeth',
          line: 'Town or city · Cape Colony',
          name: 'Gqeberha',
        },
      },
    ],
  },
];

/** The two names of Port Elizabeth, as the boards draw them. Synthetic. */
export const PORT_ELIZABETH_NAMES: NameRow[] = [
  { from: '1820', name: 'Port Elizabeth', to: '2021' },
  { from: '2021', name: 'Gqeberha', to: '' },
];

/** The line of a list with no row. */
export const NO_RESULTS = 'No people or places match';

/** The Map date of the `Map` board, and the last day a Map date can take. */
export const MAP_DATE = toDay('1901-06-14');
export const TODAY = toDay('2026-10-21');

/** The Jump to list of the `Map` board. */
export const EPOCHS: Epoch[] = [
  ...[1652, 1806, 1854, 1880, 1902, 1910, 1976, 1994].map(year => ({ year })),
  { label: 'Today', year: 2026 },
];

/** The `DateDock` samples: the contested note and the hatch of the `Map` board slider. */
export const CONTESTED_COUNT = 2;
export const CONTESTED_DAYS: Validity[] = [
  { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
];

/** The Pin of the `PinPopup` cards and the Pin popup boards: a residence at Example Farm. */
export const PIN_POPUP = {
  event: 'residence' as const,
  reading: 'From 1890 to 1905',
  recorded: 'FROM 1890 TO 1905',
};

/**
 * The three Pins of Example Farm on the fan boards, in board order: Marriage below the Place, then
 * Residence and Birth clockwise.
 */
export const FAN_PINS = [
  { event: 'marriage' as const, id: 'marriage', reading: 'In 1899' },
  {
    event: 'residence' as const,
    id: 'residence',
    reading: 'From 1890 to 1905',
  },
  { event: 'birth' as const, id: 'birth', reading: 'In 1901' },
];

/** One synthetic part of a Pin's chain: one polity from `from` to `to`, with an optional data type and parent. */
export const polityPart = (
  from: string,
  to: null | string,
  name: string,
  type?: PolityRow['type'],
  parent?: { name: string; type: PolityRow['type'] }
): PolityPart => ({
  parents: parent ? [{ ...parent, polity: parent.name }] : [],
  rows: [{ name, polity: name, ...(type && { type }) }],
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

const listedPin = (
  fields: Partial<
    Pick<ListedPin, 'chain' | 'date2' | 'latitude' | 'longitude' | 'span'>
  > &
    Pick<ListedPin, 'date1' | 'eventType' | 'placeName' | 'qualifier'>,
  year: number
): ListedPin => ({
  chain: [],
  id: `${fields.eventType}-${year}` as PinId,
  latitude: -33.9,
  longitude: 18.4,
  personId: 'sample' as PersonId,
  placeId: `place-${year}` as PlaceId,
  span: {
    validFrom: toDay(`${year}-01-01`),
    validTo: toDay(`${year + 1}-01-01`),
  },
  ...fields,
});

/**
 * The Pins of the `PinRow` card, from the `Pin-row.dc.html` board: the five of Maria, then the one
 * of Jan. The card gives the last three a reason: outside the map, outside the life, before 1652.
 */
export const LISTED_PINS: ListedPin[] = [
  listedPin(
    {
      chain: [polityPart('1652-04-06', null, 'Cape Colony', 'colony')],
      date1: '1850',
      eventType: 'birth',
      placeName: 'Wynberg',
      qualifier: 'ABT',
    },
    1850
  ),
  listedPin(
    {
      chain: [
        polityPart('1870-01-01', '1880-10-18', 'Griqualand West', 'colony'),
        polityPart('1880-10-18', '1886-01-01', 'Cape Colony', 'colony'),
      ],
      date1: '1870',
      date2: '1885',
      eventType: 'residence',
      placeName: 'Kimberley',
      qualifier: 'FROM',
    },
    1870
  ),
  listedPin(
    {
      date1: '1890',
      eventType: 'residence',
      placeName: 'Rietfontein',
      qualifier: 'EXACT',
    },
    1890
  ),
  listedPin(
    {
      date1: '1895',
      eventType: 'residence',
      // Luanda lies north of `MAX_BOUNDS`, so `offMapReasonOf` gives `outside-map`.
      latitude: -8.8,
      longitude: 13.2,
      placeName: 'Luanda',
      qualifier: 'EXACT',
    },
    1895
  ),
  listedPin(
    {
      chain: [
        polityPart(
          '1910-05-31',
          null,
          'Cape of Good Hope/Cape Province',
          'province',
          { name: 'Union of South Africa', type: 'country' }
        ),
      ],
      date1: '1930',
      eventType: 'residence',
      placeName: 'Cape Town',
      qualifier: 'EXACT',
      // `span.mts` clips a Residence after the death to an empty span, so the reason is `outside-life`.
      span: {
        validFrom: toDay('1930-01-01'),
        validTo: toDay('1930-01-01'),
      },
    },
    1930
  ),
  listedPin(
    {
      date1: '1640',
      eventType: 'baptism',
      placeName: 'Amsterdam',
      qualifier: 'EXACT',
    },
    1640
  ),
];

/** Maria of the `person-panel` board: born 1850, died 1921. Her five Pins are the first five of `LISTED_PINS`. */
export const MARIA: PersonSummary = {
  born: '1850',
  bornReading: 'In 1850',
  deceased: true,
  died: '1921',
  diedReading: 'In 1921',
  givenNames: 'Maria',
  id: 'maria',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};

/** Jan of the `person-panel-early` board: born 1615, died 1680. His one Pin is the last of `LISTED_PINS`. */
export const JAN: PersonSummary = {
  born: '1615',
  bornReading: 'In 1615',
  deceased: true,
  died: '1680',
  diedReading: 'In 1680',
  givenNames: 'Jan',
  id: 'jan',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};

/** The five Pins of Maria, in the order of the `person-panel` board. */
export const MARIA_PINS: ListedPin[] = LISTED_PINS.slice(0, 5);

/** The one Pin of Jan, dated 1640, as the `person-panel-early` board draws it. */
export const JAN_PINS: ListedPin[] = LISTED_PINS.slice(5);

/**
 * The Death of Maria with an inferred Place: the Place of her Birth (PIN-10). It names Wynberg and
 * has no chain. The `person-panel-no-place` board draws it after the Birth, `LISTED_PINS[0]`.
 */
export const MARIA_INFERRED: ListedPin = {
  ...listedPin(
    {
      date1: '1921',
      eventType: 'death',
      placeName: 'Wynberg',
      qualifier: 'EXACT',
    },
    1921
  ),
  inferredFrom: LISTED_PINS[0].id,
  placeId: LISTED_PINS[0].placeId,
};

/** The Baptism of Maria with the same inferred Place. The board draws it between the two. */
export const MARIA_BAPTISM_INFERRED: ListedPin = {
  ...listedPin(
    {
      date1: '1851',
      eventType: 'baptism',
      placeName: 'Wynberg',
      qualifier: 'EXACT',
    },
    1851
  ),
  inferredFrom: LISTED_PINS[0].id,
  placeId: LISTED_PINS[0].placeId,
};

/** Anna of the `person-panel-unmapped` board: born 1790, died 1850. */
export const ANNA: PersonSummary = {
  born: '1790',
  bornReading: 'In 1790',
  deceased: true,
  died: '1850',
  diedReading: 'In 1850',
  givenNames: 'Anna',
  id: 'anna',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};

/** The two Unmapped pins of Anna: a Baptism in 1790 and a Residence from 1820 to 1835 (PIN-10). */
export const ANNA_UNMAPPED: UnmappedPin[] = [
  {
    date1: '1790',
    eventType: 'baptism',
    id: 'baptism-1790' as PinId,
    personId: 'anna' as PersonId,
    qualifier: 'EXACT',
    span: { validFrom: toDay('1790-01-01'), validTo: toDay('1791-01-01') },
  },
  {
    date1: '1820',
    date2: '1835',
    eventType: 'residence',
    id: 'residence-1820' as PinId,
    personId: 'anna' as PersonId,
    qualifier: 'FROM',
    span: { validFrom: toDay('1820-01-01'), validTo: toDay('1836-01-01') },
  },
];

/** Twelve Pins on one Place: a fan of two rings. */
export const TWELVE_PINS = [
  'residence',
  'birth',
  'marriage',
  'death',
  'burial',
  'land',
  'occupation',
  'baptism',
  'divorce',
  'other',
  'residence',
  'birth',
].map((event, index) => ({
  event: event as (typeof EVENT_TYPES)[number],
  id: `pin-${index}`,
  reading: `In ${1888 + index * 2}`,
}));

/** The Pins of the ocean list boards: a Baptism of 1896, then a Marriage, a Death and more of 1897 and later (PIN-10). Synthetic names. */
const OCEAN_SAMPLES = [
  ['baptism', 'Hester Botha', 1896],
  ['marriage', 'Johannes du Toit', 1897],
  ['death', 'Maria Joubert', 1897],
  ['residence', 'Pieter Rossouw', 1898],
  ['birth', 'Anna Rossouw', 1899],
  ['burial', 'Jan Botha', 1900],
  ['baptism', 'Sara du Toit', 1901],
  ['marriage', 'Willem Joubert', 1902],
  ['death', 'Elsie Botha', 1903],
  ['land', 'Hendrik Rossouw', 1904],
  ['occupation', 'Susanna du Toit', 1905],
  ['other', 'Gert Joubert', 1906],
] as const;

/**
 * The first `count` rows of the ocean list boards, with no press handler: the screens add the
 * handlers they need. The synthetic Persons are not in the Tree.
 */
export const oceanSampleRows = (count: number) =>
  OCEAN_SAMPLES.slice(0, count).map(([event, name, year], index) => ({
    event: event as (typeof EVENT_TYPES)[number],
    id: `ocean-${index}`,
    name,
    reading: `In ${year}`,
    recorded: String(year),
  }));

/** What the details add to a loaded `PinPopup`. */
export const PIN_DETAILS = {
  address: 'Farm Example, district Example',
  name: 'Example Person',
};

/**
 * The map point of a `PlacedPopup` or `PlacedPinPopup` card, in px from the corner of its box.
 * `PLACED_Y` is more than `furniture-top` plus `popup-point-y`, so the popup top is not at `furniture-top`.
 */
export const PLACED_X = 380;
export const PLACED_Y = 240;

/**
 * The Pins of the chain boards. A birth at Bloemfontein in 1950 shows on the Map date
 * `CHAIN_DATE`; a residence at Johannesburg from 1990 to 2000 shows on `RANGE_DATE`.
 */
export const PIN_BLOEMFONTEIN = {
  address: 'Example Street, Bloemfontein',
  event: 'birth' as const,
  name: 'Example Person',
  reading: 'In 1950',
  recorded: '1950',
};
export const PIN_JOHANNESBURG = {
  address: 'Example Street, Johannesburg',
  event: 'residence' as const,
  name: 'Example Person',
  reading: 'From 1990 to 2000',
  recorded: 'FROM 1990 TO 2000',
};
export const RANGE_DATE = toDay('1995-01-01');

/** The point of the `ClickPopup` card and its dev page. Synthetic. */
export const CLICK_POINT = { latitude: -28.74, longitude: 25.31 };

/** The Map date of the chain boards, and their two points: Johannesburg, and a point in the sea. */
export const CHAIN_DATE = toDay('1950-01-01');
export const JOHANNESBURG = { latitude: -26.2041, longitude: 28.0473 };
export const SEA_POINT = { latitude: -34.5, longitude: 17 };

/** The tabs of a `Panel` card state: Layers and Filters, with one active filter. `body` is the id of the state's tabpanel. */
export const panelTabs = (body: string) => [
  { controls: body, label: 'Layers', value: 'layers' },
  { controls: body, count: 1, label: 'Filters', value: 'filters' },
];

/** The Pins group of the `Map` board. Its `end` holds the Event window field. */
export const PINS_GROUP = {
  heading: 'Pins',
  rows: [
    {
      checked: true,
      description: '8 of 214 shown on this date',
      id: 'pins',
      label: 'Pins',
      size: 'm' as const,
    },
    {
      checked: true,
      description: 'Larger when a date is less sure',
      id: 'halos',
      label: 'Uncertainty halos',
      size: 'm' as const,
    },
  ],
};

/** The layer groups of the `Map` board, with its default rows on. A row has no `onChange`: the card names it in `handlers`. */
export const LAYER_GROUPS = [
  {
    heading: 'Boundaries',
    rows: [
      {
        checked: true,
        description: 'Colonies, republics, provinces, homelands',
        id: 'polities',
        label: 'Polities',
      },
      {
        checked: false,
        description: '15 districts on this date',
        id: 'districts',
        label: 'Districts',
      },
    ],
  },
  {
    heading: 'Basemap',
    rows: [
      {
        checked: true,
        description: 'As they were on the map date',
        id: 'names',
        label: 'Place names',
        size: 'm' as const,
      },
      {
        checked: true,
        description: 'Many early borders follow them',
        id: 'rivers',
        label: 'Rivers',
        size: 'm' as const,
      },
    ],
  },
  PINS_GROUP,
];

/** The Filters tab choices of the `Map` board. */
export const FILTER_BRANCHES = [
  { label: 'Everyone', value: '' },
  { label: 'Ancestors of…', value: 'ancestors' },
  { label: 'Descendants of…', value: 'descendants' },
];
/** The Persons of the second field of Branch for the `with values` state. The name is synthetic. */
export const FILTER_BRANCH_PEOPLE = [
  { label: 'Choose a person', value: '' },
  { label: 'Rossouw, Pieter (1850–1901)', value: 'p2' },
];
export const FILTER_EVENT_TYPES = EVENT_TYPES.map(value => ({
  glyph: value,
  label: capitalised(value),
  value,
}));
export const FILTER_PEOPLE = [{ label: 'Anyone', value: '' }];
/** A Person for the `with values` state. The synthetic name is from `FilterFields.test.tsx`. */
export const FILTER_PEOPLE_WITH_ONE = [
  ...FILTER_PEOPLE,
  { label: 'J. Rossouw', value: 'p1' },
];
/** The sample text under Surname on the `Map` board. Spec #1058 D2 decides what Surname matches. */
export const SURNAME_HELPER = 'Matches spelling variants too (Rossouw, Rossau)';

/**
 * The rows of the Sources dialog cards and boards (NFR-08): one for each layer of `data/sources.json`,
 * a second Polities row with the longest licence, and a row with no `processing`. The rows are a frozen
 * copy, so an edit of `data/sources.json` changes no design file. `board-helpers.js` holds the same rows.
 */
export const SOURCES_SAMPLE: Source[] = [
  {
    attribution: 'Made with Natural Earth',
    author: 'Tom Patterson, Nathaniel Vaughn Kelso and contributors',
    dateChecked: '2026-10-19',
    id: 'natural-earth-land',
    layer: 'Land',
    licence: 'Public domain',
    licenceLink:
      'https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md',
    processing:
      'Natural Earth 10m v5.1.2. Clipped to southern Africa, simplified to 500 m, coordinates rounded to 4 decimals.',
    title: 'Natural Earth 10m land',
  },
  {
    attribution: 'Made with Natural Earth',
    author: 'Tom Patterson, Nathaniel Vaughn Kelso and contributors',
    dateChecked: '2026-10-19',
    id: 'natural-earth-coastline',
    layer: 'Coastline',
    licence: 'Public domain',
    licenceLink:
      'https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md',
    processing:
      'Natural Earth 10m v5.1.2. Clipped to southern Africa, simplified to 500 m, coordinates rounded to 4 decimals.',
    title: 'Natural Earth 10m coastline',
  },
  {
    attribution: 'Made with Natural Earth',
    author: 'Tom Patterson, Nathaniel Vaughn Kelso and contributors',
    dateChecked: '2026-10-19',
    id: 'natural-earth-rivers',
    layer: 'Rivers',
    licence: 'Public domain',
    licenceLink:
      'https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md',
    processing:
      'Natural Earth 10m v5.1.2, scalerank 7 and lower. Clipped to southern Africa, simplified to 500 m, coordinates rounded to 4 decimals. Some borders follow a river of this file.',
    title: 'Natural Earth 10m rivers and lake centerlines',
  },
  {
    attribution: 'afrith/historical-boundary-data (CC0-1.0)',
    author: 'afrith',
    dateChecked: '2026-10-25',
    id: 'afrith-provinces-1910',
    layer: 'Polities',
    licence: 'CC0-1.0',
    licenceLink:
      'https://github.com/afrith/historical-boundary-data/blob/fbdf94d8a561814510f5d62ec552d6d67f3488e6/LICENSE',
    processing:
      "provinces-1910.geojson at commit fbdf94d (2022-04-23). The build dissolves Cape of Good Hope, Natal and Transvaal each to one shape. The Orange Free State is Natural Earth v4.1.0's (see natural-earth-admin-1-v4). The build extends each shape by 5 km at its unshared edges and erases Natural Earth's Free State, Lesotho and eSwatini. It clips them to Natural Earth land and to Natural Earth's v5.1.2 outline of South Africa plus afrith's Walvis Bay part. So the outer edge on the Limpopo, lower Orange and Marico follows Natural Earth's. It fills the gaps up to 300 km² between them and the Free State, Lesotho and eSwatini into the neighbouring shape. It simplifies them to 500 m together with the basemap and rounds coordinates to 4 decimals. Low confidence. The Transvaal from 1910-05-31 to 1994-04-27. Natal from 1910-05-31 to 1978-04-01. The Cape from 1910-05-31 to 1978-04-01, then without Mount Currie (see afrith-provinces-1994) to 1994-03-01, then also without Walvis Bay to 1994-04-27. The author doesn't recall the sources: Free State and northern Natal equal current provincial lines, Cape–Natal current municipal ones, Cape–Transvaal probably from Trig Survey maps. Homelands are not drawn. Its own Free State is not used: its Vaal and Orange borders are off the rivers.",
    title: 'Historical provinces of South Africa, 1910',
  },
  {
    attribution: 'Walker (In copyright: cited for facts)',
    author: 'Eric A. Walker',
    dateChecked: '2026-12-31',
    id: 'walker-historical-atlas-1922',
    layer: 'Polities',
    licence: 'In copyright: cited for facts',
    licenceLink: 'https://archive.org/details/historicalatlaso00walk_0',
    processing:
      "A date of one border, and a remark on another, read from the atlas of 1922. No line, map or text comes from this work. The author died in 1976, so the work is in copyright in South Africa to the end of 2026. A date is a fact. The note of each shape, with its page, is in data/shapes/ of the project's repository.",
    title: 'Historical Atlas of South Africa',
  },
  {
    attribution: 'MapLibre',
    author: 'MapLibre contributors',
    dateChecked: '2026-10-19',
    id: 'maplibre-gl',
    layer: 'Map renderer',
    licence: 'BSD-3-Clause',
    licenceLink:
      'https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt',
    title: 'MapLibre GL JS',
  },
  {
    attribution: '© OpenStreetMap contributors',
    author: 'Photon (komoot), data © OpenStreetMap contributors',
    dateChecked: '2026-12-18',
    id: 'photon',
    layer: 'Address lookup',
    licence: 'ODbL 1.0',
    licenceLink: 'https://opendatacommons.org/licenses/odbl/1-0/',
    title: 'Photon geocoder',
  },
];

/**
 * The sources of the `Credits` states. The credits line reads only `layer` and `attribution`, and the
 * map screens compare it with the app, so each row of `data/sources.json` gives those two. The other
 * fields are fixed.
 */
export const CREDIT_SOURCES: Source[] = sourceData.sources.map(
  ({ attribution, layer }, index) => ({
    attribution,
    author: 'Example author',
    dateChecked: '2026-01-01',
    id: `credit-${index}`,
    layer,
    licence: 'Example licence',
    licenceLink: 'https://example.com/licence',
    title: 'Example source',
  })
);

export const PINS = [
  {
    date: '1901-03-14',
    event: 'marriage' as const,
    id: 'marriage',
    people: 'J. Rossouw & M. du Toit',
    title: 'Marriage',
  },
];
