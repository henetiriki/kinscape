// Throwaway: an uncovered function, to make the `test` check of #1383 fail. Never merge.
export const redRun = (value: number): number => (value > 0 ? value : -value);
