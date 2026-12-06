import type { ReactNode } from 'react';

import type { ClickPoint } from '@ks/app/components/overlays/types';

import { Text } from '@ks/app/components/foundation/Text';
import { pointText } from '@ks/app/components/overlays/ClickPopup';
import { PhoneNote, PopupTop } from '@ks/app/components/overlays/PinPopup';

import styles from '@ks/features/map/components/PointDetails.module.css';

/**
 * The details of a tap on empty map in the Map date sheet on a phone (NFR-05): the point, the chain
 * rows and the note. It has no "Add a pin here", because a phone only looks things up.
 */
export const PointDetails = ({
  chain,
  onClose,
  point,
}: {
  /** The rows of the Polities at the point; a failed lookup gives none. */
  chain?: ReactNode;
  /** Called by Close. */
  onClose: () => void;
  point: ClickPoint;
}) => (
  <>
    <div aria-label='Point details' className={styles.details} role='group'>
      <PopupTop onClose={onClose}>
        <Text variant='overline'>Point on the map</Text>
        <Text variant='monoCaption'>{pointText(point)}</Text>
      </PopupTop>
      {chain}
    </div>
    <PhoneNote foot />
  </>
);
