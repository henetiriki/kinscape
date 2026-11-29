import type { WordmarkSize } from '@ks/app/components/foundation/types';

import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/foundation/Wordmark.module.css';

const NAME = { l: 'h2', m: 'h3', s: 'h3' } as const satisfies Record<
  WordmarkSize,
  'h2' | 'h3'
>;

/**
 * The icon and "KinScape" in Bricolage 700; `iconOnly` drops the name and names the icon instead.
 * Beside the name the icon is decoration. It is not a link. `app/icon0.svg` clips its own corner.
 */
export const Wordmark = ({
  iconOnly,
  size = 'l',
}: {
  iconOnly?: boolean;
  size?: WordmarkSize;
}) => (
  <span className={styles.wordmark}>
    {/* eslint-disable-next-line @next/next/no-img-element -- an SVG: nothing for next/image to resize */}
    <img
      alt={iconOnly ? 'KinScape' : ''}
      className={styles.icon}
      data-size={size}
      src='/icon0.svg'
    />
    {!iconOnly && (
      <Text as='span' variant={NAME[size]}>
        KinScape
      </Text>
    )}
  </span>
);
