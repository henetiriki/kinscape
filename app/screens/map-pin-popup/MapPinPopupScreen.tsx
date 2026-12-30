'use client';

import type { ComponentProps } from 'react';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { PinPopup, PlacedPinPopup } from '@ks/app/components/overlays/PinPopup';
import { AreasPanel, FARM, MapFrame, noop } from '@ks/app/screens/map-frame';
import {
  CHAIN_CONTESTED,
  CHAIN_DATE,
  CHAIN_DAYS,
  MAP_DATE,
  PIN_BLOEMFONTEIN,
  PIN_JOHANNESBURG,
  PIN_POPUP,
  RANGE_DATE,
} from '@ks/lib/design/samples.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';

/** The Pin of the Place line looks: a birth at Port Elizabeth, whose date and reading each look sets. */
const PIN_PORT_ELIZABETH = {
  ...PIN_BLOEMFONTEIN,
  address: 'Example Street, Port Elizabeth',
};

/** The rows of the looks `place` and `place-unnamed`: a Pin at Port Elizabeth in 1950. */
const CAPE_ROWS = [
  { name: 'Cape of Good Hope/Cape Province', type: 'Province' },
  { name: 'Union of South Africa', type: 'Country' },
];

/** The Map date, the Pin, the rows and the state of each look. Synthetic. */
const LOOKS = {
  chain: {
    day: CHAIN_DATE,
    pin: PIN_BLOEMFONTEIN,
    rows: [
      { name: 'Orange Free State', type: 'Province' },
      { name: 'Union of South Africa', type: 'Country' },
    ],
    state: 'loaded',
  },
  // A residence at Bloemfontein from 1899 to 1905: four rows, two of them the claims of one land.
  contested: {
    day: MAP_DATE,
    pin: {
      ...PIN_JOHANNESBURG,
      address: 'Example Street, Bloemfontein',
      reading: 'From 1899 to 1905',
      recorded: 'FROM 1899 TO 1905',
    },
    rows: CHAIN_CONTESTED,
    state: 'loaded',
  },
  failed: { day: MAP_DATE, pin: PIN_POPUP, rows: undefined, state: 'failed' },
  // A Residence of 1901 whose Place comes from a Birth of about 1850: no chain, no Place line (PIN-10).
  inferred: {
    day: MAP_DATE,
    inferred: { from: 'Birth, about 1850' },
    pin: {
      address: 'Farm Example, district Example',
      event: 'residence' as const,
      name: 'Maria Rossouw',
      reading: 'In 1901',
      recorded: '1901',
    },
    rows: undefined,
    state: 'loaded',
  },
  loading: {
    day: CHAIN_DATE,
    pin: PIN_BLOEMFONTEIN,
    rows: 'loading',
    state: 'loading',
  },
  // The samples of the Place line live here: only this screen reads them (D6).
  place: {
    day: CHAIN_DATE,
    pin: PIN_PORT_ELIZABETH,
    place: { name: 'Port Elizabeth' },
    rows: CAPE_ROWS,
    state: 'loaded',
  },
  // No Place name is valid in 1790, so the line shows the nearest name with its span. The VOC Cape holds the place.
  'place-1790': {
    day: toDay('1790-01-01'),
    pin: { ...PIN_PORT_ELIZABETH, reading: 'In 1790', recorded: '1790' },
    place: { name: 'Port Elizabeth', span: '1820–2021' },
    rows: [{ name: 'VOC Cape', type: 'Colony' }],
    state: 'loaded',
  },
  'place-2022': {
    day: toDay('2022-01-01'),
    pin: { ...PIN_PORT_ELIZABETH, reading: 'In 2022', recorded: '2022' },
    place: { name: 'Gqeberha' },
    rows: [
      { name: 'Eastern Cape', type: 'Province' },
      { name: 'Republic of South Africa', type: 'Country' },
    ],
    state: 'loaded',
  },
  // A Place with no name: a desktop reads "Name this place", and a phone has no line.
  'place-unnamed': {
    day: CHAIN_DATE,
    pin: PIN_PORT_ELIZABETH,
    place: {},
    rows: CAPE_ROWS,
    state: 'loaded',
  },
  range: {
    day: RANGE_DATE,
    pin: PIN_JOHANNESBURG,
    rows: CHAIN_DAYS,
    state: 'loaded',
  },
} as const;

type Look = keyof typeof LOOKS;

/** Bloemfontein on the board of the `contested` look, in px. */
const BLOEMFONTEIN_POINT = { x: 996, y: 268 };

/** One active filter, so the badge of "Filters" shows 1. */
const ONE_FILTER = { ...NO_FILTERS, surnames: ['Rossouw'] };

/**
 * The props of the popup of a look, with no Place line `onOpen`. A desktop adds `noop` to it,
 * because only a desktop opens the dialog.
 */
export const popupOf = (
  look: Look
): Omit<ComponentProps<typeof PinPopup>, 'form'> => {
  const sample = LOOKS[look];
  const { pin, rows, state } = sample;

  return {
    ...pin,
    chain: rows && <ChainRows rows={rows} />,
    inferred: 'inferred' in sample ? sample.inferred : undefined,
    place: 'place' in sample ? sample.place : undefined,
    state,
  };
};

/**
 * The map screen's frame with the Pin popup open at Example Farm, and no map: the boards
 * `pin-popup-chain`, `pin-popup-chain-range`, `pin-popup-chain-loading`, `pin-popup-chain-phone`,
 * `map-pin-popup-failed`, the Place line boards and `pin-popup-contested`. Synthetic data throughout.
 */
export const MapPinPopupScreen = ({ look }: { look: Look }) => {
  const popup = popupOf(look);
  const contested = look === 'contested';
  const point = contested ? BLOEMFONTEIN_POINT : FARM.desktop;

  return (
    <MapFrame
      day={LOOKS[look].day}
      details={<PinPopup {...popup} form='inline' onName={noop} />}
      panel={contested ? <AreasPanel filters={ONE_FILTER} /> : undefined}>
      {phone =>
        phone ? undefined : (
          <PlacedPinPopup
            {...popup}
            {...point}
            inferred={popup.inferred && { ...popup.inferred, onGive: noop }}
            onName={noop}
            place={popup.place && { ...popup.place, onOpen: noop }}
          />
        )
      }
    </MapFrame>
  );
};
