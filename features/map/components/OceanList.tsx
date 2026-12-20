'use client';

import type { OceanRow } from '@ks/features/map/types';

import { TextLink } from '@ks/app/components/actions/TextLink';
import { LoadingBar } from '@ks/app/components/feedback/LoadingBar';
import { Text } from '@ks/app/components/foundation/Text';
import {
  escCloses,
  Floating,
  PhoneNote,
  PopupTop,
} from '@ks/app/components/overlays/PinPopup';
import { OCEAN_GROUP_NAME } from '@ks/features/map/components/CountMarker';
import { PinLines } from '@ks/features/map/components/PinRow';
import { fanPinName } from '@ks/lib/ui/EventGlyph';

import styles from '@ks/features/map/components/OceanList.module.css';

/** The heading of the list, and the name of its frame. */
export const OCEAN_LABEL = 'Pins with no known place';

/** The selector of the ocean group, for the focus and for the place of the list. */
export const GROUP_SELECTOR = `button[aria-label^="${OCEAN_GROUP_NAME}"]`;

/** The selector of the "Give a place" link of a row, for the focus. */
export const giveSelector = (id: string) =>
  `[aria-label="${OCEAN_LABEL}"] [data-give="${id}"]`;

/** The selector of Close of the list, for the focus. */
export const CLOSE_SELECTOR = `[aria-label="${OCEAN_LABEL}"] button[aria-label="Close"]`;

const Name = ({
  loading,
  locked,
  name,
  onName,
}: { locked: boolean } & Pick<OceanRow, 'loading' | 'name' | 'onName'>) => {
  if (loading) return <LoadingBar width='m' />;

  if (!name) return <span />;

  return locked || !onName ? (
    <Text variant='body'>{name}</Text>
  ) : (
    <TextLink onClick={onName}>{name}</TextLink>
  );
};

const Give = ({
  locked,
  row,
}: {
  locked: boolean;
  row: Pick<OceanRow, 'event' | 'id' | 'onGive' | 'reading'>;
}) => {
  if (!row.onGive) return null;

  if (locked) return <Text variant='body'>Give a place</Text>;

  return (
    <TextLink
      aria-label={`Give a place, ${fanPinName({ event: row.event, reading: row.reading })}`}
      data-give={row.id}
      onClick={row.onGive}>
      Give a place
    </TextLink>
  );
};

/**
 * The list of the Unmapped pins that the ocean group counts (PIN-10). `floating` is the popup of a
 * desktop, which `PlacedAt` places; `inline` fills the Map date sheet of a phone, with its note.
 * `locked` draws the names and "Give a place" as plain text while a Pin form is open.
 */
export const OceanList = ({
  form = 'floating',
  locked = false,
  onClose,
  rows,
}: {
  form?: 'floating' | 'inline';
  locked?: boolean;
  onClose?: () => void;
  rows: OceanRow[];
}) => {
  const body = (
    <>
      <PopupTop onClose={onClose}>
        <Text as='h3' variant='h3'>
          {OCEAN_LABEL}
        </Text>
      </PopupTop>
      <ul className={styles.rows}>
        {rows.map(row => (
          <li className={styles.row} key={row.id}>
            <div className={styles.line}>
              <Name
                loading={row.loading}
                locked={locked}
                name={row.name}
                onName={row.onName}
              />
              <Give locked={locked} row={row} />
            </div>
            <PinLines
              event={row.event}
              reading={row.reading}
              recorded={row.recorded}
            />
          </li>
        ))}
      </ul>
    </>
  );

  return form === 'floating' ? (
    <Floating label={OCEAN_LABEL} onClose={onClose} pointer='none'>
      {body}
    </Floating>
  ) : (
    <>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc inside the list closes it; the list itself is not a tab stop */}
      <div
        aria-label={OCEAN_LABEL}
        className={styles.inline}
        onKeyDown={escCloses(onClose)}
        role='group'>
        {body}
      </div>
      <PhoneNote foot />
    </>
  );
};
