import type { KeyboardEvent } from 'react';

import type { ListedPin, PersonPins } from '@ks/lib/domain/pins/types';

import { DateText } from '@ks/app/components/actions/DateText';
import { IconButton } from '@ks/app/components/actions/IconButton';
import { Icon } from '@ks/app/components/foundation/Icon';
import { Text } from '@ks/app/components/foundation/Text';
import { isFreeEscape } from '@ks/app/components/overlays/useDismiss';
import { PinRow } from '@ks/features/map/components/PinRow';
import { offMapReasonOf } from '@ks/lib/domain/pins/off-map.mts';

import styles from '@ks/features/map/components/PersonPanel.module.css';

/**
 * The Pin rows of one Person, in the order given (EXP-05). Each row gets its reason from
 * `offMapReasonOf`, with `years` as the Event window of the map. The phone sheet shows the same list.
 */
export const PinList = ({
  onEdit,
  onSelect,
  pins,
  years,
}: {
  onEdit?: (pin: ListedPin) => void;
  onSelect: (pin: ListedPin) => void;
  pins: ListedPin[];
  years: number;
}) =>
  pins.map(pin => (
    <PinRow
      key={pin.id}
      onEdit={onEdit}
      onSelect={onSelect}
      pin={pin}
      reason={offMapReasonOf(pin, years)}
    />
  ));

/**
 * The left panel of the map for one Person: the name, the life dates and Close, over the list of
 * Pins that scrolls (EXP-05). Esc with the focus in the panel calls `onClose` and keeps the Esc from
 * the document, so an open Pin popup stays open.
 */
export const PersonPanel = ({
  onClose,
  onEdit,
  onSelect,
  pins: { person, pins },
  years,
}: {
  onClose: () => void;
  onEdit?: (pin: ListedPin) => void;
  onSelect: (pin: ListedPin) => void;
  pins: PersonPins;
  years: number;
}) => {
  const closeOnEscape = (event: KeyboardEvent) => {
    if (!isFreeEscape(event.nativeEvent)) return;

    event.preventDefault();
    onClose();
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc inside the panel closes it; the panel itself is not a tab stop
    <aside
      aria-label='Person panel'
      className={styles.panel}
      onKeyDown={closeOnEscape}>
      <div className={styles.head}>
        <div className={styles.titles}>
          <Text as='h3' variant='h3'>
            {`${person.givenNames} ${person.surname}`}
          </Text>
          <DateText dates={person} />
        </div>
        <span className={styles.close}>
          <IconButton label='Close' onClick={onClose}>
            <Icon name='close' size='m' />
          </IconButton>
        </span>
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a keyboard user scrolls a list that has no button, such as one with only rows that carry a reason */}
      <div className={styles.body} data-density='dense' tabIndex={0}>
        <PinList
          onEdit={onEdit}
          onSelect={onSelect}
          pins={pins}
          years={years}
        />
      </div>
    </aside>
  );
};
