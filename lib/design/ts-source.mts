import ts from 'typescript';

/** The parsed source of a `.ts` or `.tsx` file, with the parent of each node. */
export const sourceOf = (file: string, text: string): ts.SourceFile =>
  ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
