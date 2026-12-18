import type { MouseEvent, ReactNode } from 'react';

import type { ControlState } from '@ks/app/components/foundation/types';
import type { ResultGroup, ResultRow } from '@ks/app/components/overlays/types';

import { PickerRow } from '@ks/app/components/actions/PickerRow';
import { Text } from '@ks/app/components/foundation/Text';
import { PlaceRow } from '@ks/app/components/overlays/PlaceRow';

import styles from '@ks/app/components/overlays/SearchResults.module.css';

/** The id of the option of a row: the list's `id`, a hyphen and the row's id. */
export const optionId = (list: string, rowId: string) => `${list}-${rowId}`;

type OnPick = (row: ResultRow) => void;

const Row = ({
  active,
  onPick,
  row,
}: {
  active: boolean;
  onPick: OnPick;
  row: ResultRow;
}) => {
  const state: ControlState | undefined = active ? 'hover' : undefined;
  const common = { onClick: () => onPick(row), state, tabIndex: -1 };

  return row.kind === 'person' ? (
    <PickerRow {...row.props} {...common} />
  ) : (
    <PlaceRow {...row.props} {...common} />
  );
};

const Group = ({
  activeId,
  group,
  id,
  onPick,
}: {
  activeId?: string;
  group: ResultGroup;
  id: string;
  onPick: OnPick;
}) => {
  const headingId = `${optionId(id, group.id)}-heading`;

  return (
    <div
      aria-labelledby={group.heading ? headingId : undefined}
      className={styles.group}
      role='group'>
      {group.heading && (
        <Text as='h3' id={headingId} variant='overline'>
          {group.heading}
        </Text>
      )}
      {group.rows.map(row => {
        const rowId = optionId(id, row.id);

        return (
          <div
            aria-selected={rowId === activeId}
            className={styles.option}
            id={rowId}
            key={row.id}
            role='option'>
            <Row active={rowId === activeId} onPick={onPick} row={row} />
          </div>
        );
      })}
      {group.more && (
        <p className={styles.line} role='status'>
          <Text variant='small'>{group.more}</Text>
        </p>
      )}
    </div>
  );
};

/**
 * The results of a search (EXP-04): a listbox of groups. Each group has a heading, its rows and an
 * optional "more" line. The list leaves out a group with no rows. With no rows in any group, the
 * list holds only the `empty` line. A caller gives each row as data, and `activeId` is the option
 * id of the row with the active look. The caller sets the width and the place. A `footer` follows
 * the listbox on the same surface, outside it, and shows only while a row shows.
 */
export const SearchResults = ({
  activeId,
  empty,
  footer,
  groups,
  id,
  label,
  onPick,
}: {
  /** The option id (`optionId`) of the active row. */
  activeId?: string;
  /** The line that shows when no group has a row. */
  empty: string;
  /** A line under the rows, such as a credit. The arrow keys skip it. */
  footer?: ReactNode;
  groups: ResultGroup[];
  id: string;
  label: string;
  onPick: OnPick;
}) => {
  const shown = groups.filter(group => group.rows.length > 0);
  const framed = footer !== undefined && shown.length > 0;
  // A press on the list or the footer keeps the focus in the field.
  const keepFocus = (event: MouseEvent) => event.preventDefault();
  const listbox = (
    <div
      aria-label={label}
      className={framed ? styles.rows : styles.list}
      id={id}
      onMouseDown={framed ? undefined : keepFocus}
      role='listbox'
      tabIndex={-1}>
      {shown.length === 0 ? (
        <p className={styles.line} role='status'>
          <Text variant='small'>{empty}</Text>
        </p>
      ) : (
        shown.map(group => (
          <Group
            activeId={activeId}
            group={group}
            id={id}
            key={group.id}
            onPick={onPick}
          />
        ))
      )}
    </div>
  );

  return framed ? (
    <div className={styles.framed} onMouseDown={keepFocus} role='presentation'>
      {listbox}
      {footer}
    </div>
  ) : (
    listbox
  );
};
