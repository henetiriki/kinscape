import type { CSSProperties, ReactNode } from 'react';

import type { FilledIconName } from '@ks/app/components/foundation/types';

import { FilledIcon } from '@ks/app/components/foundation/Icon';

import styles from '@ks/app/components/feedback/Alert.module.css';

/** The tokens of a tone share its name: `--error-bg`, `--error-border` and `--error`. */
const toneStyle = (tone: FilledIconName) =>
  ({
    '--tone-bg': `var(--${tone}-bg)`,
    '--tone-border': `var(--${tone}-border)`,
    '--tone-text': `var(--${tone})`,
  }) as CSSProperties;

/** A problem or note about one part of the screen. An error is announced at once; the rest politely. */
export const Alert = ({
  aside,
  children,
  title,
  tone,
}: {
  /** A note at the right of the title line. */
  aside?: ReactNode;
  children: ReactNode;
  title?: string;
  tone: FilledIconName;
}) => (
  <div
    className={styles.alert}
    role={tone === 'error' ? 'alert' : 'status'}
    style={toneStyle(tone)}>
    <FilledIcon name={tone} />
    <span className={styles.body}>
      {title && (
        <span className={styles.titleRow}>
          <span className={styles.title}>{title}</span>
          {aside}
        </span>
      )}
      <span className={styles.line}>{children}</span>
    </span>
  </div>
);
