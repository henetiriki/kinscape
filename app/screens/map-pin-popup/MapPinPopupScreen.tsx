'use client';

import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { PinPopup, PlacedPinPopup } from '@ks/app/components/overlays/PinPopup';
import { FARM, MapFrame } from '@ks/app/screens/map-frame';
import {
  CHAIN_DATE,
  CHAIN_DAYS,
  MAP_DATE,
  PIN_BLOEMFONTEIN,
  PIN_JOHANNESBURG,
  PIN_POPUP,
  RANGE_DATE,
} from '@ks/lib/design/samples.mts';

/** The Map date, the Pin, the rows and the state of each look. Synthetic. */
const LOOKS = {
  chain: {
    day: CHAIN_DATE,
    pin: PIN_BLOEMFONTEIN,
    rows: [{ name: 'Orange Free State' }],
    state: 'loaded',
  },
  failed: { day: MAP_DATE, pin: PIN_POPUP, rows: undefined, state: 'failed' },
  loading: {
    day: CHAIN_DATE,
    pin: PIN_BLOEMFONTEIN,
    rows: 'loading',
    state: 'loading',
  },
  // The sample of the Place line lives here: only this screen reads it (D6).
  place: {
    day: CHAIN_DATE,
    pin: { ...PIN_BLOEMFONTEIN, address: 'Example Street, Port Elizabeth' },
    place: { name: 'Port Elizabeth' },
    rows: [{ name: 'Cape of Good Hope' }],
    state: 'loaded',
  },
  range: {
    day: RANGE_DATE,
    pin: PIN_JOHANNESBURG,
    rows: CHAIN_DAYS,
    state: 'loaded',
  },
} as const;

/**
 * The map screen's frame with the Pin popup open at Example Farm, and no map: the boards
 * `pin-popup-chain`, `pin-popup-chain-range`, `pin-popup-chain-loading`, `pin-popup-chain-phone`
 * and `map-pin-popup-failed`. Synthetic data throughout.
 */
export const MapPinPopupScreen = ({ look }: { look: keyof typeof LOOKS }) => {
  const sample = LOOKS[look];
  const { day, pin, rows, state } = sample;
  const popup = {
    ...pin,
    chain: rows && <ChainRows rows={rows} />,
    place: 'place' in sample ? sample.place : undefined,
    state,
  };

  return (
    <MapFrame day={day} details={<PinPopup {...popup} form='inline' />}>
      {phone =>
        phone ? undefined : <PlacedPinPopup {...popup} {...FARM.desktop} />
      }
    </MapFrame>
  );
};
