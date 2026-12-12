'use client';

import { Toast } from '@ks/app/components/feedback/Toast';
import { MapFrame } from '@ks/app/screens/map-frame';
import { NO_RESULTS, PHONE_ROSS_RESULTS } from '@ks/lib/design/samples.mts';

/* v8 ignore next -- the boards have no handlers to run; the component tests prove them */
const noop = () => {};

const LIST = {
  defaultOpen: true,
  defaultValue: 'Ross',
  empty: NO_RESULTS,
  onPick: noop,
  results: PHONE_ROSS_RESULTS,
};

// After a pick the list is closed and the field keeps the name.
const PICKED = {
  defaultValue: 'Rietfontein',
  empty: NO_RESULTS,
  onPick: noop,
  results: [],
};

/**
 * The boards `map-phone-search` and `map-phone-search-place-no-pins` on the phone map of 1901-06-14.
 * With no `variant`, the pill holds "Ross" and its list starts open. With `place-no-pins`, the pill
 * holds "Rietfontein", the list is closed and the toast offers "Jump to 1898". Synthetic data throughout.
 */
export const MapPhoneSearchScreen = ({
  variant,
}: {
  variant?: 'place-no-pins';
}) =>
  variant === 'place-no-pins' ? (
    <MapFrame
      search={PICKED}
      toast={phone => (
        <Toast action='Jump to 1898' placed={phone} tone='info'>
          No pins at Rietfontein in 1901.
        </Toast>
      )}
    />
  ) : (
    <MapFrame search={LIST} />
  );
