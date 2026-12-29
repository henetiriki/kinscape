import type { ReactNode } from 'react';

import { useId } from 'react';

import type { IconName } from '@ks/app/components/foundation/types';

import { Button } from '@ks/app/components/actions/Button';
import { IconButton } from '@ks/app/components/actions/IconButton';
import { ProgressBar } from '@ks/app/components/feedback/ProgressBar';
import { Icon } from '@ks/app/components/foundation/Icon';

import styles from '@ks/app/components/feedback/NoticeCard.module.css';

/** With an `href` the action is a link. */
type Action = { href?: string; label: string; onClick?: () => void };

const Actions = ({ actions }: { actions: Action[] }) => (
  <div className={styles.actions}>
    {actions.map(({ href, label, onClick }, i) => {
      const variant = i === 0 ? 'primary' : 'secondary';

      return href === undefined ? (
        <Button key={label} onClick={onClick} size='s' variant={variant}>
          {label}
        </Button>
      ) : (
        <Button
          href={href}
          key={label}
          onClick={onClick}
          size='s'
          variant={variant}>
          {label}
        </Button>
      );
    })}
  </div>
);

/**
 * Says what is going on in one line and offers at most two ways out. It never takes focus.
 * With `progress` (0 to 100) it is the loading form and announces politely.
 */
export const NoticeCard = ({
  actions,
  children,
  icon,
  onClose,
  phone,
  progress,
  size,
  title,
}: {
  /** Up to two buttons; the first is primary. */
  actions?: [Action, Action] | [Action];
  /** The one line. */
  children: ReactNode;
  icon?: IconName;
  /** With it, a Close icon button ends the head row. It takes no focus until the user presses it. */
  onClose?: () => void;
  /** The phone sample of its component card: 360 wide with 44 buttons. */
  phone?: boolean;
  progress?: number;
  /** `large`: the icon on top, an H3 title, 360 wide as the plain card. */
  size?: 'large';
  title: string;
}) => {
  const titleId = useId();
  const loading = progress !== undefined;

  return (
    <div
      aria-live={loading ? 'polite' : undefined}
      className={styles.card}
      data-icon={icon}
      data-phone={phone || undefined}
      data-progress={loading || undefined}
      data-size={size}
      role='status'>
      <div className={styles.head}>
        {icon && (
          <span className={styles.icon}>
            <Icon name={icon} size={size === 'large' ? 'l' : 'm'} />
          </span>
        )}
        <div className={styles.text}>
          <span
            className={size === 'large' ? styles.largeTitle : styles.title}
            id={titleId}>
            {title}
          </span>
          {loading && <ProgressBar labelledBy={titleId} value={progress} />}
          <span className={styles.line}>{children}</span>
        </div>
        {onClose && (
          <span className={styles.close}>
            <IconButton label='Close' onClick={onClose}>
              <Icon name='close' size='m' />
            </IconButton>
          </span>
        )}
      </div>
      {actions && <Actions actions={actions} />}
    </div>
  );
};
