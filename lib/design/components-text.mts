/** A quoted string of a Components bullet that a source file also holds as a whole string (C1525): the code is the one home of the copy. */

import ts from 'typescript';

const MIN_WORDS = 3;
const QUOTE = /["“”]/;

const collapsed = (text: string): string =>
  text
    .split(/\s/)
    .filter(word => word !== '')
    .join(' ');

/** The bold name of a bullet: `- **Name:** …` or `- **Name** (…)`. */
const nameOf = (bullet: string): string =>
  bullet.slice(4).split('**')[0].replace(/:$/, '');

/** Each string literal, template literal without a substitution and JSX text of `text` with enough words, as the string and its `file:line`. A comment never counts. */
const literalsOf = (file: string, text: string): [string, string][] => {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const found: [string, string][] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isJsxText(node)
    ) {
      const value = collapsed(node.text);

      if (value.split(' ').length >= MIN_WORDS) {
        found.push([
          value,
          `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
        ]);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(source);

  return found;
};

/** One message for each quoted string of `bullets` (`- **Name:** …` lines) with 3 or more words that a file of `files` (path → text) holds as a whole string literal or JSX text. */
export const repeatedStrings = (
  bullets: string[],
  files: Record<string, string>
): string[] => {
  // The first file wins: `new Map` keeps the last entry of a key, so reverse the list.
  const held = new Map(
    Object.entries(files)
      .flatMap(([file, text]) => literalsOf(file, text))
      .reverse()
  );

  return bullets.flatMap(bullet =>
    bullet
      .split(QUOTE)
      .filter((_, index) => index % 2 === 1)
      .map(collapsed)
      .filter(quoted => held.has(quoted))
      .map(
        quoted =>
          `The bullet "${nameOf(bullet)}" quotes "${quoted}", which ${held.get(quoted)} holds. Delete the string. Name the file that holds the copy.`
      )
  );
};
