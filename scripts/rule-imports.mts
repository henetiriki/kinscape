// Every agent loads each file that CLAUDE.md imports (plans/chores/C1314-rule-topic-files.md). A CI
// run reads those files from the checkout, so each load list must name every import, or the run
// reads the PR branch's copy. load-agent-files.test.ts runs this on each list.
export const importsOf = (claudeMd: string): string[] =>
  claudeMd.match(/^@(\S+)$/gm)?.map(line => line.slice(1)) ?? [];

// The imports that a space-separated list of paths lacks. A caller that gets a file another way
// names it in `skip`.
export const missingImports = (
  imports: string[],
  list: string,
  skip: string[] = []
): string[] => {
  const names = new Set(list.split(/\s+/));

  return imports.filter(file => !skip.includes(file) && !names.has(file));
};
