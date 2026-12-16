import type { ComponentProps, ElementType } from 'react';

import type { PickerRow } from '@ks/app/components/actions/PickerRow';
import type { IconName } from '@ks/app/components/foundation/types';
import type { PlaceRow } from '@ks/app/components/overlays/PlaceRow';
import type { EventType } from '@ks/lib/ui/types';

/** One level of the Jurisdiction chain; `detail` says what the name was before. */
export type ChainLevel = { detail?: string; level: string; name: string };

/** A point on the map in decimal degrees. */
export type ClickPoint = { latitude: number; longitude: number };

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
export type ResultRow = { id: string } & (
  | { kind: 'person'; props: RowProps<typeof PickerRow> }
  | { kind: 'place'; props: RowProps<typeof PlaceRow> }
);

/** The props of a row, less the ones that the list sets. */
type RowProps<Row extends ElementType> = Omit<
  ComponentProps<Row>,
  'onClick' | 'state' | 'tabIndex'
>;
