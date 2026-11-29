/** The number literals of a TypeScript source and the module `const` that holds them. The size check (`sizes.mts`) and the map check (`map-sizes.mts`) read both. */

import ts from 'typescript';

import type { NumberLiteral } from '#ks/lib/design/types.ts';

const NUMBER_TEXT = /^(\d*\.\d+|\d+)(px)?$/;

/** Each number literal in `node`. With `strings`, a string that holds only a number counts too. */
export const numberLiterals = (
  node: ts.Node,
  strings = false
): NumberLiteral[] => {
  const found: NumberLiteral[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isNumericLiteral(child)) {
      found.push({ node: child, text: child.text });
    } else if (
      strings &&
      (ts.isStringLiteral(child) ||
        ts.isNoSubstitutionTemplateLiteral(child)) &&
      NUMBER_TEXT.test(child.text)
    ) {
      found.push({ node: child, text: child.text.replace(/px$/, '') });
    }

    ts.forEachChild(child, visit);
  };

  visit(node);

  return found;
};

/** The initialiser of each `const` at the top of the file, by name. `keep` drops an initialiser. */
export const moduleConsts = (
  source: ts.SourceFile,
  keep: (initialiser: ts.Expression) => boolean = () => true
): Map<string, ts.Expression> =>
  new Map(
    source.statements
      .filter(ts.isVariableStatement)
      .flatMap(statement =>
        statement.declarationList.declarations.flatMap(declaration =>
          ts.isIdentifier(declaration.name) &&
          declaration.initializer &&
          keep(declaration.initializer)
            ? [[declaration.name.text, declaration.initializer] as const]
            : []
        )
      )
  );
