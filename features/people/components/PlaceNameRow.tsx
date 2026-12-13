'use client';

import type { NameRow, NameRowErrors } from '@ks/lib/domain/places/types.ts';

import { IconButton } from '@ks/app/components/actions/IconButton';
import { TextField } from '@ks/app/components/forms/TextField';
import { Icon } from '@ks/app/components/foundation/Icon';
import { FuzzyDateField } from '@ks/features/people/components/FuzzyDateField';
import { MAX_NAME } from '@ks/lib/domain/persons/schemas.mts';

import styles from '@ks/features/people/components/PlaceNameRow.module.css';

type PlaceNameRowArgs = {
  /**
   * A count that the caller raises when it sets the dates of the row: a new count makes the date
   * fields read `row` again.
   */
  checks?: number;
  /** The message of each field that a check refused. */
  errors?: NameRowErrors;
  onChange: (row: NameRow) => void;
  onRemove: () => void;
  row: NameRow;
};

/** One name of a Place (EXP-04): the name, an optional From and To, and a button that removes it. */
export const PlaceNameRow = ({
  checks = 0,
  errors = {},
  onChange,
  onRemove,
  row,
}: PlaceNameRowArgs) => {
  const name = row.name.trim();

  return (
    <div className={styles.row}>
      <TextField
        autoComplete='off'
        error={errors.name}
        label='Name'
        maxLength={MAX_NAME}
        onChange={event => onChange({ ...row, name: event.target.value })}
        value={row.name}
      />
      <FuzzyDateField
        defaultValue={row.from}
        error={errors.from}
        key={`from-${checks}`}
        label='From'
        onInput={event => onChange({ ...row, from: event.currentTarget.value })}
      />
      <FuzzyDateField
        defaultValue={row.to}
        error={errors.to}
        key={`to-${checks}`}
        label='To'
        onInput={event => onChange({ ...row, to: event.currentTarget.value })}
      />
      <span className={styles.remove}>
        <IconButton
          label={name === '' ? 'Remove name' : `Remove ${name}`}
          onClick={onRemove}>
          <Icon name='close' size='m' />
        </IconButton>
      </span>
    </div>
  );
};
