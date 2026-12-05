/** The text under the `## <heading>` of a Markdown file, with the heading line first. Empty if none. */
export const section = (text: string, heading: string): string =>
  text.split(/^## /m).find(part => part.split('\n')[0] === heading) ?? '';

const SEPARATOR = /^\| *:?-/;

/**
 * The rules of a section: each list item, and each body row of a table. A header row is not a
 * rule, whatever it says: no table line comes before it, and the `| ---` line comes before each body row.
 */
export const ruleLines = (text: string): string[] =>
  text
    .split('\n')
    .filter(
      (line, index, lines) =>
        line.startsWith('- ') ||
        (line.startsWith('|') &&
          !SEPARATOR.test(line) &&
          (lines[index - 1] ?? '').startsWith('|'))
    );
