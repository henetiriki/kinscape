/** Decoration, never read: a square turned 45°. `base` draws it, and `className` sets its place. */
export const Pointer = ({
  base,
  className,
}: {
  base: string;
  className?: string;
}) => (
  <span
    aria-hidden
    className={className ? `${base} ${className}` : base}
    data-testid='pointer'
  />
);
