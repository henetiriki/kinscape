/**
 * Runs the steps of a script so that one failed step does not stop the others. A step that throws
 * logs `describe(what, message)`, gives `undefined` and makes `hasFailed()` true.
 */
export const attempter = <W,>(
  describe: (what: W, message: string) => string
) => {
  let failed = false;
  const attempt = <T,>(what: W, action: () => T): T | undefined => {
    try {
      return action();
    } catch (error) {
      failed = true;
      console.error(describe(what, (error as Error).message));

      return undefined;
    }
  };

  return { attempt, hasFailed: () => failed };
};
