import type { BoundaryVersion } from '#ks/lib/domain/boundaries/types.ts';

/**
 * Keeps the result of `compute` for each list of versions. The page asks on each request and the
 * list does not change, so the work runs once for each list.
 */
export const byList = <Result extends object>(
  compute: (boundaries: readonly BoundaryVersion[]) => Result
) => {
  const kept = new WeakMap<readonly BoundaryVersion[], Result>();

  return (boundaries: readonly BoundaryVersion[]): Result => {
    const found = kept.get(boundaries) ?? compute(boundaries);

    kept.set(boundaries, found);

    return found;
  };
};
