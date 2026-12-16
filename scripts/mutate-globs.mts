// The one split of a KINSCAPE_MUTATE value, for stryker.config.mjs and for the test that reads the
// scopes of mutation.yml. A comma inside braces also splits, so a scope has no braces.
export const splitGlobs = (text: string): string[] =>
  text
    .split(',')
    .map(glob => glob.trim())
    .filter(glob => glob !== '');
