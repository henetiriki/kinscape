import { useState } from 'react';

/** The state of a save that a dialog or a form shows. `start` clears the last problem and shows the wait. */
export const useSaveState = () => {
  const [conflict, setConflict] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const start = () => {
    setConflict(false);
    setFailed(false);
    setSaving(true);
  };

  return {
    conflict,
    failed,
    saving,
    setConflict,
    setFailed,
    setSaving,
    start,
  };
};
