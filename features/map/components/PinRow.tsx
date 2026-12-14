import { useId } from 'react';

import type { ControlState } from '@ks/app/components/foundation/types';
import type { ListedPin, OffMapReason } from '@ks/lib/domain/pins/types';

import { TextLink } from '@ks/app/components/actions/TextLink';
import { Text } from '@ks/app/components/foundation/Text';
import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { fanPinName } from '@ks/features/map/components/PinFan';
import { readFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date-text.mts';
import { formatFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { chainRowsOf } from '@ks/lib/domain/pins/chain.mts';
import { EventGlyph, eventLabel } from '@ks/lib/ui/EventGlyph';

import styles from '@ks/features/map/components/PinRow.module.css';

const REASON_TEXT: Record<OffMapReason, string> = {
  'before-map': 'Not on the map: it starts in 1652.',
  'outside-life': "Not on the map: its date is outside the person's life.",
  'outside-map': 'Not on the map: this place is outside it.',
};

/**
 * One Pin of the Person panel (EXP-05). With no `reason` the content is one button that runs
 * `onSelect`. With a `reason` the Pin is not on the map, so the content is plain text with no hover.
 * `onEdit` adds an "Edit" link beside the content. Each handler gets the Pin.
 */
export const PinRow = ({
  onEdit,
  onSelect,
  pin,
  reason,
  state,
}: {
  onEdit?: (pin: ListedPin) => void;
  onSelect?: (pin: ListedPin) => void;
  pin: ListedPin;
  reason?: OffMapReason;
  state?: ControlState;
}) => {
  const placeId = useId();
  const chainId = useId();
  const reading = readFuzzyDate(pin);
  const name = fanPinName({ event: pin.eventType, reading });
  const showChain = reason === undefined || reason === 'outside-life';

  const content = (
    <>
      <span className={styles.overline}>
        <EventGlyph event={pin.eventType} />
        <Text variant='overline'>{eventLabel(pin.eventType)}</Text>
      </span>
      <Text variant='title'>{reading}</Text>
      <Text variant='monoCaption'>{formatFuzzyDate(pin)}</Text>
      {pin.placeName && (
        <Text as='span' id={placeId} variant='body'>
          {pin.placeName}
        </Text>
      )}
      {reason && <Text variant='small'>{REASON_TEXT[reason]}</Text>}
      {showChain && (
        <span className={styles.chain} id={chainId}>
          <ChainRows rows={chainRowsOf(pin.chain)} />
        </span>
      )}
    </>
  );
  const describedBy = [pin.placeName && placeId, showChain && chainId]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.item}>
      {reason ? (
        <div className={styles.row} data-static=''>
          {content}
        </div>
      ) : (
        <button
          aria-describedby={describedBy}
          aria-label={name}
          className={styles.row}
          data-state={state}
          onClick={() => onSelect?.(pin)}
          type='button'>
          {content}
        </button>
      )}
      {onEdit && (
        <TextLink onClick={() => onEdit(pin)}>
          Edit
          <span className={styles.hidden}>, {name}</span>
        </TextLink>
      )}
    </div>
  );
};
