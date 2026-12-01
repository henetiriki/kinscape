import styles from '@ks/app/components/feedback/LoadingBar.module.css';

/**
 * A grey bar, 20px high, that stands where text will be. Its width is a step: `xs`, `s`, `m` or
 * `l`. A loading state uses it. A screen reader skips it (`aria-hidden`), because the part that
 * holds it sets `aria-busy`.
 */
export const LoadingBar = ({ width }: { width: 'l' | 'm' | 's' | 'xs' }) => (
  <span
    aria-hidden='true'
    className={styles.bar}
    data-bar=''
    data-testid='loading-bar'
    data-width={width}
  />
);
