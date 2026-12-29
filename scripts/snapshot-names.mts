// A file of its own, not `lib/design/shots.mts`: a `.ts` e2e spec loads that module as CommonJS,
// and an `import` of it from a script that a `.mts` spec loads then fails.

/** Throws if a name of `names` is no snapshot of `all`. */
export const checkNames = (names: string[], all: string[]): void => {
  const unknown = names.filter(name => !all.includes(name));

  if (unknown.length > 0) {
    throw new Error(`No snapshot named: ${unknown.join(', ')}`);
  }
};
