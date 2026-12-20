import { useId } from 'react';

import type { ControlState } from '@ks/app/components/foundation/types';
import type { RowPin } from '@ks/features/map/types';
import type { ListedPin, OffMapReason } from '@ks/lib/domain/pins/types';
import type { EventType } from '@ks/lib/ui/types';

import { TextLink } from '@ks/app/components/actions/TextLink';
import { Text } from '@ks/app/components/foundation/Text';
import { ChainRows } from '@ks/app/components/overlays/ChainRows';
import { readFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date-text.mts';
import { formatFuzzyDate } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { chainRowsOf } from '@ks/lib/domain/pins/chain.mts';
import { isMapped } from '@ks/lib/domain/pins/map-pins.mts';
import { EventGlyph, eventLabel, fanPinName } from '@ks/lib/ui/EventGlyph';

import styles from '@ks/features/map/components/PinRow.module.css';

const REASON_TEXT: Record<OffMapReason, string> = {
  'before-map': 'Not on the map: it starts in 1652.',
  'outside-life': "Not on the map: its date is outside the person's life.",
  'outside-map': 'Not on the map: this place is outside it.',
};

/** The Pin that gave an inferred Place: what its name needs. */
type Giver = Pick<ListedPin, 'date1' | 'date2' | 'eventType' | 'qualifier'>;

/** The note under the Place name: where an inferred Place came from, or that the Place is not known (PIN-10). */
const noteOf = (
  pin: RowPin,
  giver: Giver | undefined,
  reason: OffMapReason | undefined
): string | undefined => {
  if (!isMapped(pin)) {
    return reason ? 'No known place' : 'No known place: shown off the coast';
  }

  return pin.inferredFrom && giver
    ? `Place inferred from ${fanPinName({ event: giver.eventType, reading: readFuzzyDate(giver) })}`
    : undefined;
};

type Ids = { chainId: string; noteId: string; placeId: string };

/**
 * What a row shows besides its dates: the note, the chain and the ids of what the button's
 * description names. Only a Pin with its own Place shows a chain (PIN-05). A reason hides the
 * chain, except `outside-life`.
 */
const partsOf = (
  pin: RowPin,
  giver: Giver | undefined,
  reason: OffMapReason | undefined,
  ids: Ids
) => {
  const note = noteOf(pin, giver, reason);
  const chain =
    isMapped(pin) &&
    !pin.inferredFrom &&
    (reason === undefined || reason === 'outside-life')
      ? pin.chain
      : undefined;
  const describedBy = [
    isMapped(pin) && pin.placeName && ids.placeId,
    note && ids.noteId,
    chain && ids.chainId,
  ]
    .filter(Boolean)
    .join(' ');

  return { chain, describedBy, note };
};

/** The first three lines of a Pin: the event type, the reading of its date and the date as recorded. The ocean list shares them. */
export const PinLines = ({
  event,
  reading,
  recorded,
}: {
  event: EventType;
  reading: string;
  recorded: string;
}) => (
  <>
    <span className={styles.overline}>
      <EventGlyph event={event} />
      <Text variant='overline'>{eventLabel(event)}</Text>
    </span>
    <Text variant='title'>{reading}</Text>
    <Text variant='monoCaption'>{recorded}</Text>
  </>
);

/** The parts of a row: the overline, the dates, the Place, the note, the reason and the chain. The ids are those that the button's description names. */
const Content = ({
  chain,
  ids,
  note,
  pin,
  reason,
}: {
  chain: ListedPin['chain'] | undefined;
  ids: Ids;
  note?: string;
  pin: RowPin;
  reason?: OffMapReason;
}) => (
  <>
    <PinLines
      event={pin.eventType}
      reading={readFuzzyDate(pin)}
      recorded={formatFuzzyDate(pin)}
    />
    {isMapped(pin) && pin.placeName && (
      <Text as='span' id={ids.placeId} variant='body'>
        {pin.placeName}
      </Text>
    )}
    {note && (
      <Text as='span' id={ids.noteId} variant='small'>
        {note}
      </Text>
    )}
    {reason && <Text variant='small'>{REASON_TEXT[reason]}</Text>}
    {chain && (
      <span className={styles.chain} id={ids.chainId}>
        <ChainRows rows={chainRowsOf(chain)} />
      </span>
    )}
  </>
);

/**
 * One Pin of the Person panel (EXP-05). With no `reason` the content is one button that runs
 * `onSelect`. With a `reason` the Pin is not on the map, so the content is plain text with no hover.
 * `onEdit` adds an "Edit" link beside the content. Each handler gets the Pin. `giver` is the Pin that
 * gave the Place of an inferred Place (PIN-10). A row with an inferred Place or with no Place shows
 * no chain (PIN-05).
 */
export const PinRow = ({
  giver,
  onEdit,
  onSelect,
  pin,
  reason,
  state,
}: {
  giver?: Giver;
  onEdit?: (pin: RowPin) => void;
  onSelect?: (pin: RowPin) => void;
  pin: RowPin;
  reason?: OffMapReason;
  state?: ControlState;
}) => {
  const ids: Ids = { chainId: useId(), noteId: useId(), placeId: useId() };
  const name = fanPinName({
    event: pin.eventType,
    reading: readFuzzyDate(pin),
  });
  const { chain, describedBy, note } = partsOf(pin, giver, reason, ids);
  const content = (
    <Content chain={chain} ids={ids} note={note} pin={pin} reason={reason} />
  );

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
        <span className={styles.edit}>
          <TextLink onClick={() => onEdit(pin)}>
            Edit
            <span className={styles.hidden}>, {name}</span>
          </TextLink>
        </span>
      )}
    </div>
  );
};
