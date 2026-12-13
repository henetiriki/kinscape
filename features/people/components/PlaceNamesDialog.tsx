'use client';

import { useState } from 'react';

import type {
  ReloadedNames,
  SaveNamesResult,
} from '@ks/features/people/components/types.ts';
import type { PlaceId } from '@ks/lib/domain/ids/types.ts';
import type {
  NameRow,
  NameRowErrors,
  PlaceNamesRequest,
} from '@ks/lib/domain/places/types.ts';

import { Button } from '@ks/app/components/actions/Button';
import { Alert } from '@ks/app/components/feedback/Alert';
import { Text } from '@ks/app/components/foundation/Text';
import { Dialog } from '@ks/app/components/overlays/Dialog';
import { PlaceNameRow } from '@ks/features/people/components/PlaceNameRow';
import {
  checkRows,
  EMPTY_ROW,
  rowsOf,
} from '@ks/lib/domain/places/name-rows.mts';
import { MAX_PLACE_NAMES } from '@ks/lib/domain/places/schemas.mts';

import styles from '@ks/features/people/components/PlaceNamesDialog.module.css';

type Entry = { key: number; row: NameRow };

type PlaceNamesDialogProps = {
  /** Called when the dialog should go: after a save, and after Cancel, Close or Esc. */
  onClose: () => void;
  placeId: PlaceId;
  /** Reads the saved names again, or answers undefined if the read failed. */
  reload: () => Promise<ReloadedNames | undefined>;
  /** The saved names of the Place as a server read them, or one empty row for a Place with no name. */
  rows: NameRow[];
  /** Saves the names. A rejection reads as a failed save. */
  save: (request: {
    input: PlaceNamesRequest;
    version: number;
  }) => Promise<SaveNamesResult>;
  /** The Place `version` that the client read with `rows`. */
  version: number;
};

const entriesOf = (rows: readonly NameRow[], from: number): Entry[] =>
  rows.map((row, index) => ({ key: from + index, row }));

const textOf = (entries: readonly Entry[]): string =>
  JSON.stringify(entries.map(({ row }) => row));

const useRows = (initial: readonly NameRow[], version: number) => {
  const [entries, setEntries] = useState(() => entriesOf(initial, 0));
  const [next, setNext] = useState(initial.length);
  // The text that the rows started with, so a row that the user restores is no change.
  const [start, setStart] = useState(() => textOf(entries));
  const [read, setRead] = useState(version);
  const [errors, setErrors] = useState<NameRowErrors[]>([]);
  // A new count makes the date fields read their rows again.
  const [checks, setChecks] = useState(0);

  const replace = (rows: readonly NameRow[], newVersion: number) => {
    const fresh = entriesOf(rows, next);

    setEntries(fresh);
    setNext(next + rows.length);
    setStart(textOf(fresh));
    setRead(newVersion);
    setErrors([]);
    setChecks(count => count + 1);
  };

  return {
    add: () => {
      setEntries([...entries, { key: next, row: EMPTY_ROW }]);
      setNext(next + 1);
    },
    change: (index: number, row: NameRow) => {
      const old = entries[index]!.row;
      const fixed = { ...errors[index] };

      for (const field of ['from', 'name', 'to'] as const) {
        if (row[field] !== old[field]) delete fixed[field];
      }

      setErrors(errors.map((error, at) => (at === index ? fixed : error)));
      setEntries(
        entries.map((entry, at) => (at === index ? { ...entry, row } : entry))
      );
    },
    changed: textOf(entries) !== start,
    checks,
    entries,
    errors,
    read,
    remove: (index: number) => {
      setEntries(entries.filter((_, at) => at !== index));
      setErrors(errors.filter((_, at) => at !== index));
    },
    replace,
    setChecks,
    setErrors,
  };
};

const useSave = (
  props: PlaceNamesDialogProps,
  rows: ReturnType<typeof useRows>
) => {
  const { onClose, placeId, reload, save } = props;
  const [conflict, setConflict] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const checked = checkRows(
      rows.entries.map(({ row }) => row),
      placeId
    );

    if (!checked.ok) {
      rows.setErrors(checked.error);
      rows.setChecks(count => count + 1);

      return;
    }

    rows.setErrors([]);
    setConflict(false);
    setFailed(false);
    setSaving(true);

    const result = await save({
      input: checked.value,
      version: rows.read,
    }).catch(() => undefined);

    if (result?.ok) {
      onClose();

      return;
    }

    setSaving(false);

    if (result?.error === 'conflict') {
      setConflict(true);
    } else {
      setFailed(true);
    }
  };

  const reloadRows = async () => {
    const fresh = await reload().catch(() => undefined);

    if (fresh === undefined) {
      setConflict(false);
      setFailed(true);

      return;
    }

    setConflict(false);
    setFailed(false);
    rows.replace(rowsOf(fresh.names), fresh.version);
  };

  return { conflict, failed, reloadRows, saving, submit };
};

const Alerts = ({
  conflict,
  failed,
  onReload,
}: {
  conflict: boolean;
  failed: boolean;
  onReload: () => void;
}) => (
  <>
    {failed && (
      <Alert title="Couldn't save the names" tone='error'>
        Your names are still here. Try again.
      </Alert>
    )}
    {conflict && (
      <div className={styles.alert}>
        <Alert title='These names changed while you were editing' tone='error'>
          Nothing was saved. Reload to see the latest names, then make your
          changes again.
        </Alert>
        <Button onClick={onReload}>Reload</Button>
      </div>
    )}
  </>
);

const LeaveDialog = ({
  onKeep,
  onLeave,
  open,
}: {
  onKeep: () => void;
  onLeave: () => void;
  open: boolean;
}) => (
  <Dialog onClose={onKeep} open={open} title='Leave without saving?'>
    <Text as='p' variant='body'>
      You changed these names. If you leave now, the changes are lost.
    </Text>
    <div className={styles.actions}>
      <Button onClick={onKeep} variant='primary'>
        Keep editing
      </Button>
      <Button onClick={onLeave}>Leave without saving</Button>
    </div>
  </Dialog>
);

const NamesForm = ({
  onCancel,
  rows,
  saved,
}: {
  onCancel: () => void;
  rows: ReturnType<typeof useRows>;
  saved: ReturnType<typeof useSave>;
}) => {
  const full = rows.entries.length >= MAX_PLACE_NAMES;

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={event => {
        event.preventDefault();
        void saved.submit();
      }}>
      <Alerts
        conflict={saved.conflict}
        failed={saved.failed}
        onReload={() => void saved.reloadRows()}
      />
      <div className={styles.rows}>
        {rows.entries.map(({ key, row }, index) => (
          <PlaceNameRow
            checks={rows.checks}
            errors={rows.errors[index]}
            key={key}
            onChange={next => rows.change(index, next)}
            onRemove={() => rows.remove(index)}
            row={row}
          />
        ))}
      </div>
      <div className={styles.add}>
        <Button disabled={full} onClick={rows.add}>
          Add a name
        </Button>
        {full && <Text variant='small'>Up to {MAX_PLACE_NAMES} names.</Text>}
      </div>
      <div className={styles.actions}>
        <Button
          busy={saved.saving ? 'Saving…' : undefined}
          type='submit'
          variant='primary'>
          Save
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
};

/**
 * The "Place names" dialog (EXP-04): add, edit and remove the names of one Place. Save checks the
 * rows, then calls `save` with the `version` that the dialog read. A conflict offers "Reload". If a
 * row changed, Cancel, Close and Esc ask "Leave without saving?" first. Mount it when it opens.
 */
export const PlaceNamesDialog = (props: PlaceNamesDialogProps) => {
  const rows = useRows(props.rows, props.version);
  const saved = useSave(props, rows);
  const [leaving, setLeaving] = useState(false);

  const ask = () => {
    if (rows.changed) setLeaving(true);
    else props.onClose();
  };

  return (
    <>
      <Dialog
        onCancel={event => {
          // The browser would close the dialog and drop the rows, so ask first.
          if (rows.changed) {
            event.preventDefault();
            setLeaving(true);
          }
        }}
        onClose={ask}
        open
        title='Place names'>
        <NamesForm onCancel={ask} rows={rows} saved={saved} />
      </Dialog>
      <LeaveDialog
        onKeep={() => setLeaving(false)}
        onLeave={() => {
          setLeaving(false);
          props.onClose();
        }}
        open={leaving}
      />
    </>
  );
};
