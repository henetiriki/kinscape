import type { ReactNode } from 'react';

import { Pointer } from '@ks/app/components/foundation/Pointer';

import styles from '@ks/app/components/feedback/Callout.module.css';

/** The error box of one control; the control points at it with `aria-describedby={id}`. */
export const Callout = ({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id: string;
}) => (
  <div
    className={className ? `${styles.callout} ${className}` : styles.callout}
    id={id}
    role='alert'>
    {children}
  </div>
);

/** The caller sets `bottom` and `left` on `className`. */
export const CalloutPointer = ({ className }: { className?: string }) => (
  <Pointer base={styles.pointer} className={className} />
);
