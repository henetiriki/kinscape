import { hatchStyle } from '@ks/lib/ui/hatch';

import styles from '@ks/features/map/components/ContestedNote.module.css';

const noteText = (count: number) =>
  `${count} contested ${count === 1 ? 'claim' : 'claims'} on this date`;

/** The longest text of the note. `keep` sizes the box by it, so the box has one width on each date. */
const WIDEST = noteText(2);

/**
 * How many claims on the Map date are contested, with the hatch swatch. Nothing at zero.
 * With `keep` the box stays at zero, empty and as wide as the plural text, so the dock does not move
 * when a claim starts or ends. The sizing text is a CSS `content`, so no second copy is in the DOM.
 */
export const ContestedNote = ({
  count,
  keep = false,
}: {
  count: number;
  keep?: boolean;
}) =>
  (count > 0 || keep) && (
    <span
      className={styles.note}
      data-testid='contested-note'
      data-widest={WIDEST}
      style={hatchStyle}>
      {count > 0 && (
        <span className={styles.line}>
          <span aria-hidden='true' className={styles.swatch} />
          {noteText(count)}
        </span>
      )}
    </span>
  );
