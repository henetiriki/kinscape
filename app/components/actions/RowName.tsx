import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/actions/RowName.module.css';

/** The name of a Person in a row, and a note under it. */
export const RowName = ({
  givenNames,
  note,
  surname,
}: {
  givenNames: string;
  note?: string;
  surname: string;
}) => (
  <span className={styles.name}>
    <Text as='span' variant='title'>
      {surname}, {givenNames}
    </Text>
    {note && <Text variant='small'>{note}</Text>}
  </span>
);
