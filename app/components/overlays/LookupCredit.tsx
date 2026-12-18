import { TextLink } from '@ks/app/components/actions/TextLink';
import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/overlays/LookupCredit.module.css';

const COPYRIGHT = 'https://www.openstreetmap.org/copyright';

/**
 * The credit line that ends a list of address matches (NFR-08). It sits outside the listbox, so the
 * arrow keys skip it, and its link takes Tab focus. It wraps and never truncates.
 */
export const LookupCredit = ({
  href = COPYRIGHT,
}: {
  /** The page that "OpenStreetMap" links to. */
  href?: string;
}) => (
  <p className={styles.credit}>
    <Text as='span' variant='small'>
      Search by Photon · ©{' '}
      <TextLink href={href} size='small'>
        OpenStreetMap
      </TextLink>{' '}
      contributors
    </Text>
  </p>
);
