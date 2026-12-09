'use client';

import { useEffect } from 'react';

import { Icon } from '@ks/app/components/foundation/Icon';
import { motionMs } from '@ks/design/tokens.generated.ts';

import styles from '@ks/app/components/feedback/Toast.module.css';

/**
 * The result of an action. A success toast asks to be removed after 4 seconds; an error or info toast stays
 * until Esc, its action, or the owner calls `onDismiss`. The owner removes the toast.
 */
export const Toast = ({
  action,
  children,
  onAction,
  onDismiss,
  placed,
  tone,
}: {
  action?: string;
  children: string;
  onAction?: () => void;
  onDismiss?: () => void;
  /** Fix it at its phone position, above the date sheet. */
  placed?: boolean;
  tone: 'error' | 'info' | 'success';
}) => {
  useEffect(() => {
    if (tone !== 'success' || !onDismiss) return;

    const timer = setTimeout(onDismiss, motionMs.read);

    return () => clearTimeout(timer);
  }, [onDismiss, tone]);

  return (
    <div
      className={`${styles.shape} ${styles.toast} ${styles[tone]}`}
      data-placed={placed ? '' : undefined}
      onKeyDown={event => {
        if (event.key === 'Escape') onDismiss?.();
      }}
      role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={tone} />
      <span className={styles.message}>{children}</span>
      {action && (
        <button
          className={styles.action}
          onClick={() => {
            onAction?.();
            onDismiss?.();
          }}
          type='button'>
          {action}
        </button>
      )}
    </div>
  );
};
