import type { Precision } from '@ks/lib/domain/map/types';

import { KeyHint } from '@ks/app/components/actions/KeyHint';

import styles from '@ks/features/map/components/DateKeyHints.module.css';

/** What the page keys do: `,` and `.` step the Map date, and Shift steps ten. The slider and option groups keep the arrow keys. */
export const DateKeyHints = ({ precision }: { precision: Precision }) => (
  <span className={styles.hints}>
    <KeyHint>,</KeyHint>
    <KeyHint>.</KeyHint>1 {precision} · with <KeyHint>Shift</KeyHint>×10
  </span>
);
