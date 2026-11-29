/** The map check: a number literal in the value of a MapLibre paint or layout size key reads a `map` token instead (D4, D14). */

import ts from 'typescript';

/** A paint or layout key that holds a size: it ends in one of these. */
const SIZE_KEY =
  /-(width|size|radius|opacity|offset|padding|blur|spacing|dasharray|translate)$/;

/** A `.ts` file of `features/map/` outside tests. */
export const isMapFile = (path: string): boolean =>
  /^features\/map\/.+\.ts$/.test(path) &&
  !/(^|\/)__tests__\//.test(path) &&
  !/\.(test|spec)\.ts$/.test(path);

const numberLiterals = (node: ts.Node): ts.NumericLiteral[] => {
  const found: ts.NumericLiteral[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isNumericLiteral(child)) found.push(child);

    ts.forEachChild(child, visit);
  };

  visit(node);

  return found;
};

const isFunction = (node: ts.Node): boolean =>
  ts.isArrowFunction(node) || ts.isFunctionExpression(node);

/** The names that a value reads: each identifier that is not the member name of a property access. */
const namesIn = (node: ts.Node): string[] => {
  const found: string[] = [];
  const visit = (child: ts.Node) => {
    if (
      ts.isIdentifier(child) &&
      !(
        ts.isPropertyAccessExpression(child.parent) &&
        child.parent.name === child
      )
    ) {
      found.push(child.text);
    }

    ts.forEachChild(child, visit);
  };

  visit(node);

  return found;
};

/** One message for each number literal in the value of a size key, or in the module `const` that the value names. A `const` that holds a function passes. */
export const mapSizeProblems = (file: string, text: string): string[] => {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const consts = new Map<string, ts.Expression>(
    source.statements
      .filter(ts.isVariableStatement)
      .flatMap(statement =>
        statement.declarationList.declarations.flatMap(declaration =>
          ts.isIdentifier(declaration.name) &&
          declaration.initializer &&
          !isFunction(declaration.initializer)
            ? [[declaration.name.text, declaration.initializer] as const]
            : []
        )
      )
  );
  const lineOf = (node: ts.Node) =>
    source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const problems = new Map<number, string>();
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isStringLiteral(node.name) || ts.isIdentifier(node.name)) &&
      SIZE_KEY.test(node.name.text)
    ) {
      const key = node.name.text;
      const literals = [
        ...numberLiterals(node.initializer),
        ...namesIn(node.initializer).flatMap(name =>
          consts.has(name) ? numberLiterals(consts.get(name)!) : []
        ),
      ];

      for (const literal of literals) {
        problems.set(
          literal.getStart(),
          `${file}:${lineOf(literal)}: ${literal.text} in "${key}" is a hand-typed map size: read a map token`
        );
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(source);

  return [...problems.entries()]
    .toSorted(([a], [b]) => a - b)
    .map(([, message]) => message);
};
