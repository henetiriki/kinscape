import { LoadingBar } from '@ks/app/components/feedback/LoadingBar';
import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/overlays/ChainRows.module.css';

/**
 * The Polities that hold a point on the Map date, one name per row. An empty list says that no
 * boundary is known. A row with a `type`, `days` or both shows them on one small line under its
 * name, with no gap, joined by " · ". `'loading'` shows a
 * `LoadingBar` where the rows will be.
 */
export const ChainRows = ({
  rows,
}: {
  rows: 'loading' | readonly { days?: string; name: string; type?: string }[];
}) => {
  if (rows === 'loading') {
    return <LoadingBar width='l' />;
  }

  if (rows.length === 0) {
    return <Text variant='small'>No boundary known on this date</Text>;
  }

  return (
    <ul className={styles.rows}>
      {rows.map(({ days, name, type }, index) => {
        const small = [type, days].filter(Boolean).join(' · ');

        return (
          // The rows are sorted, so an index is stable, and two Polities can share a name.
          <li className={styles.row} key={`${index}-${name}`}>
            <Text variant='title'>{name}</Text>
            {small && <Text variant='small'>{small}</Text>}
          </li>
        );
      })}
    </ul>
  );
};
