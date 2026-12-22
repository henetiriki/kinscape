'use client';

import { Toast } from '@ks/app/components/feedback/Toast';
import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { ClickPopup } from '@ks/app/components/overlays/ClickPopup';
import { MapFrame } from '@ks/app/screens/map-frame';
import { AddPinButton } from '@ks/features/map/components/AddPinButton';
import { PointDetails } from '@ks/features/map/components/PointDetails';
import {
  CHAIN_DATE,
  CHAIN_NAMES,
  JOHANNESBURG,
  SEA_POINT,
} from '@ks/lib/design/samples.mts';

/* v8 ignore next -- the board has no panel to open; the component tests prove the handlers */
const noop = () => {};

/** The point of the boards `pin-click-chain` and `pin-click-no-boundary`, in px, on a desktop. */
const BOARD_POINT = { x: 760, y: 330 };

/** The rows and the point of each look: Johannesburg on 1950-01-01, and a point in the sea. */
const LOOKS = {
  chain: { point: JOHANNESBURG, rows: CHAIN_NAMES },
  none: { point: SEA_POINT, rows: [] },
};

const ClickLook = ({ look }: { look: keyof typeof LOOKS }) => {
  const { point, rows } = LOOKS[look];
  const chain = <ChainRows rows={rows} />;

  return (
    <MapFrame
      action={<AddPinButton />}
      day={CHAIN_DATE}
      details={<PointDetails chain={chain} onClose={noop} point={point} />}>
      {phone =>
        phone ? undefined : (
          <ClickPopup
            chain={chain}
            onAdd={noop}
            point={point}
            {...BOARD_POINT}
          />
        )
      }
    </MapFrame>
  );
};

const SavedLook = () => (
  <MapFrame
    action={<AddPinButton />}
    day={CHAIN_DATE}
    toast={phone => (
      <Toast placed={phone} tone='success'>
        Pin saved. Transvaal, Union of South Africa
      </Toast>
    )}
  />
);

/**
 * The map screen's frame on 1950-01-01, and no map. The looks `chain` and `none` open the click
 * popup at the point of the board: the boards `pin-click-chain`, `pin-click-no-boundary` and
 * `pin-click-chain-phone`. A phone shows the point in the Map date sheet. The look `saved` opens
 * no popup and shows the toast of the board `pin-saved-toast`. Synthetic data throughout.
 */
export const ClickChainScreen = ({
  look,
}: {
  look: 'saved' | keyof typeof LOOKS;
}) => (look === 'saved' ? <SavedLook /> : <ClickLook look={look} />);
