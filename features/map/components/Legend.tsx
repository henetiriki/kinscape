import type { CSSProperties, ReactNode } from 'react';

import type { EventType, LegendRow } from '@ks/lib/ui/types';

import { Text } from '@ks/app/components/foundation/Text';
import { map } from '@ks/design/tokens.generated.ts';
import { dashArray } from '@ks/lib/domain/map/ring.mts';
import { EventGlyph } from '@ks/lib/ui/EventGlyph';
import { HATCH_LINE } from '@ks/lib/ui/hatch';
import { BASE_LEGEND_ROWS } from '@ks/lib/ui/legend.mts';

import styles from '@ks/features/map/components/Legend.module.css';

/** The swatch values, as the map draws them; the Legend follows `map.*` in `tokens.generated.ts`. */
const LEGEND_VARS = {
  '--legend-area': map.area.fill,
  '--legend-area-line': map.area.colour,
  '--legend-area-width': `${map.area.width}px`,
  '--legend-border': map.border.colour,
  '--legend-border-width': `${map.border.width}px`,
  '--legend-dash': `${map.border['dash-on']} ${map.border['dash-off']}`,
  '--legend-fill': map.polity['free-state'],
  '--legend-halo': map['pin-halo'].colour,
  '--legend-halo-opacity': map['pin-halo'].opacity,
  '--legend-hatch': HATCH_LINE,
  '--legend-pin': map.pin.colour,
  '--legend-pin-opacity': map.pin['fuzzy-opacity'],
  '--legend-pin-stroke': map.pin.halo,
  '--legend-pin-stroke-width': map.pin['halo-width'],
} as CSSProperties;

const GLYPHS: [EventType, string][] = [
  ['birth', 'Birth'],
  ['residence', 'Residence'],
  ['marriage', 'Marriage'],
  ['death', 'Death'],
];

/** A row with the disc of a Pin, inside the ring that `children` draws. */
const DiscRow = ({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) => (
  <span className={styles.row}>
    <svg aria-hidden='true' className={styles.pinBox} role='img'>
      {children}
      <circle className={styles.pin} cx='50%' cy='50%' r='5' />
    </svg>
    {label}
  </span>
);

const UncertainRow = () => (
  <DiscRow label='Uncertain date (ABT, BEF, AFT…)'>
    <circle className={styles.halo} cx='50%' cy='50%' r='11' />
  </DiscRow>
);

/** The radius of the ring on the swatch, smaller than the ring of the map. */
const SWATCH_RADIUS = 10.5;

/** The row "Inferred place": the disc of "Uncertain date" inside the dashed ring of the map (PIN-10). */
const InferredRow = () => (
  <DiscRow label='Inferred place'>
    <circle
      className={styles.ring}
      cx='50%'
      cy='50%'
      r={SWATCH_RADIUS}
      strokeDasharray={dashArray({
        dashes: map.inferred.dashes,
        radius: SWATCH_RADIUS,
      })}
      strokeWidth='1.6'
    />
  </DiscRow>
);

/** The row "No known place": the pill of the ocean group, a `--pin` pill with a white edge (PIN-10). */
const NoPlaceRow = () => (
  <span className={styles.row}>
    <span aria-hidden='true' className={styles.pill} />
    No known place
  </span>
);

/**
 * "Reading the map": how borders, contested claims, uncertain dates and Event types are drawn. The
 * swatches are decoration. A line and a pin take percentages of their box, so they fill it when it
 * grows with the text. `rows` lists the rows to draw, and the default is all of them but
 * "Inferred place" and "No known place". The live map lists only the marks it draws.
 */
export const Legend = ({
  rows = BASE_LEGEND_ROWS,
}: {
  rows?: readonly LegendRow[];
}) => {
  const has = (row: LegendRow) => rows.includes(row);

  return (
    <div className={styles.legend} style={LEGEND_VARS}>
      <Text as='h3' variant='overline'>
        Reading the map
      </Text>
      {has('border') && (
        <span className={styles.row}>
          <svg aria-hidden='true' className={styles.stroke} role='img'>
            <line className={styles.line} x1='3%' x2='97%' y1='50%' y2='50%' />
          </svg>
          Border as recorded
        </span>
      )}
      {has('approximate') && (
        <span className={styles.row}>
          <svg aria-hidden='true' className={styles.stroke} role='img'>
            <line
              className={`${styles.line} ${styles.dashed}`}
              x1='3%'
              x2='97%'
              y1='50%'
              y2='50%'
            />
          </svg>
          Approximate border
        </span>
      )}
      {has('area') && (
        <span className={styles.row}>
          <span aria-hidden='true' className={styles.area} />
          Approximate area
        </span>
      )}
      {has('contested') && (
        <span className={styles.row}>
          <span aria-hidden='true' className={styles.hatch} />
          Contested claim
        </span>
      )}
      {has('uncertain') && <UncertainRow />}
      {has('inferred') && <InferredRow />}
      {has('noPlace') && <NoPlaceRow />}
      {has('events') && (
        <span className={styles.glyphs}>
          {GLYPHS.map(([event, name]) => (
            <span key={event}>
              <EventGlyph event={event} /> {name}
            </span>
          ))}
        </span>
      )}
    </div>
  );
};
