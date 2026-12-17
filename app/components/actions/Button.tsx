import type { ComponentProps, ReactNode } from 'react';

import type {
  ControlState,
  IconName,
} from '@ks/app/components/foundation/types';

import { Icon } from '@ks/app/components/foundation/Icon';
import { KitLink } from '@ks/app/components/foundation/link';

import styles from '@ks/app/components/actions/Button.module.css';

type Base = {
  /** Fills the width of its container. */
  full?: boolean;
  /** A leading icon, or the only content of an icon-only Button. */
  icon?: IconName;
  /** Fully round, as Play. */
  round?: boolean;
  /** Heights 48, 40, 28 and 28. */
  size?: 'l' | 'm' | 's' | 'xs';
  state?: ControlState;
  variant?: 'primary' | 'secondary';
  /** Lets the label wrap when the container is narrower than the Button, as at 200% text. The height grows from that of size m. */
  wrap?: boolean;
};

type Busy = {
  /** The busy text. While set, the Button shows a spinner and it, and is disabled. */
  busy?: string;
};

// With no children the Button is icon-only, so it must be named and cannot be busy.
type Content =
  | { children: ReactNode; label?: string }
  | ({ children?: never; icon: IconName; label: string } & NotBusy);

// With an href the props are the anchor props, and `disabled` and `busy` are type errors.
type ElementProps =
  | ({
      disabled?: never;
      href: string;
    } & Base &
      NotBusy &
      Omit<ComponentProps<'a'>, 'href' | Omitted>)
  | ({ href?: never } & Base & Busy & Omit<ComponentProps<'button'>, Omitted>);

type NotBusy = { busy?: never };

type Omitted = 'aria-label' | 'children' | 'className';

const ICON_SIZE = { l: 'm', m: 's', s: 's', xs: 's' } as const;

/**
 * An action: primary for the one main action in a view, secondary for the rest.
 * With an `href` it draws the `LinkContext` link with the same look and states.
 */
export const Button = ({
  busy,
  children,
  full,
  icon,
  label,
  round,
  size = 'm',
  state,
  variant = 'secondary',
  wrap,
  ...rest
}: Content & ElementProps) => {
  const shared = {
    'aria-label': label,
    className: `${styles.btn} ${variant === 'primary' ? styles.btnPrimary : styles.btnSecondary}`,
    'data-full': full || undefined,
    'data-icon-only': children === undefined || undefined,
    'data-round': round || undefined,
    'data-size': size === 'm' ? undefined : size,
    'data-state': state,
    'data-wrap': wrap || undefined,
  };
  const content = (
    <>
      {(busy !== undefined || icon) && (
        <Icon
          name={busy !== undefined ? 'spinner' : (icon as IconName)}
          size={ICON_SIZE[size]}
        />
      )}
      {busy ?? children}
    </>
  );

  if (rest.href !== undefined) {
    return (
      <KitLink {...shared} {...rest} href={rest.href}>
        {content}
      </KitLink>
    );
  }

  return (
    <button
      {...shared}
      aria-busy={busy !== undefined || undefined}
      type='button'
      {...rest}
      disabled={busy !== undefined || rest.disabled}>
      {content}
    </button>
  );
};
