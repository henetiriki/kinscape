import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { trackedFiles } from '@ks/scripts/tracked-files.mts';

const root = join(import.meta.dirname, '../../..');

type Held = { cross: boolean; local: string[] };

/** What each class of `css` composes: `cross` for a `from` composes, `local` for the classes of the same file. */
const classesOf = (css: string): Map<string, Held> => {
  const classes = new Map<string, Held>();
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .matchAll(/(?<=^|[{}])\s*\.([\w-]+)\s*\{([^{}]*)\}/g);

  for (const [, name, body] of rules) {
    const held = classes.get(name) ?? { cross: false, local: [] };

    for (const [, value] of body.matchAll(/composes:([^;]+);/g)) {
      const [names, from] = value.split(' from ');

      if (from === undefined) held.local.push(...names.trim().split(' '));
      else held.cross = true;
    }

    classes.set(name, held);
  }

  return classes;
};

/** True if the class, or a local class that it composes, has a `from` composes. */
const holdsCross = (
  name: string,
  classes: Map<string, Held>,
  seen = new Set<string>()
): boolean => {
  const held = classes.get(name);

  if (held === undefined || seen.has(name)) return false;

  seen.add(name);

  return held.cross || held.local.some(next => holdsCross(next, classes, seen));
};

/** One message for each class that composes a local class which holds a `from` composes. */
const chainProblems = (css: string): string[] => {
  const classes = classesOf(css);

  return [...classes].flatMap(([name, { local }]) =>
    local
      .filter(next => holdsCross(next, classes))
      .map(
        next =>
          `.${name} composes .${next}, and .${next} holds a composes from another file: compose it in .${name}`
      )
  );
};

// NFR-06: the app build drops the `composes ... from` of a class that another class composes locally.
describe('chainProblems', () => {
  it('fails a class that composes a local class with a `from` composes', () => {
    expect(
      chainProblems(
        ".shape { composes: label from './type.module.css'; color: red; }\n.pill { composes: shape; height: 1px; }"
      )
    ).toEqual([
      '.pill composes .shape, and .shape holds a composes from another file: compose it in .pill',
    ]);
  });

  it('follows a chain of local classes', () => {
    expect(
      chainProblems(
        ".a { composes: label from './type.module.css'; }\n.b { composes: a; }\n.c { composes: b; }"
      )
    ).toEqual([
      '.b composes .a, and .a holds a composes from another file: compose it in .b',
      '.c composes .b, and .b holds a composes from another file: compose it in .c',
    ]);
  });

  it('reads a class that is the first rule inside a block', () => {
    expect(
      chainProblems(
        "@media (hover: hover) { .a { composes: label from './type.module.css'; } }\n.b { composes: a; }"
      )
    ).toEqual([
      '.b composes .a, and .a holds a composes from another file: compose it in .b',
    ]);
  });

  it('does not read a class that only ends a compound selector', () => {
    expect(
      chainProblems(
        ".a .b { composes: label from './type.module.css'; }\n.c { composes: b; }"
      )
    ).toEqual([]);
  });

  it('passes a class that composes from another file itself', () => {
    expect(
      chainProblems(
        ".shape { color: red; }\n.pill { composes: shape; composes: label from './type.module.css'; }"
      )
    ).toEqual([]);
  });

  it('passes a local class that composes only local classes', () => {
    expect(
      chainProblems(
        '.base { color: red; }\n.a { composes: base; }\n.b { composes: a base; }'
      )
    ).toEqual([]);
  });

  it('passes a class that composes another file, which composes in that file', () => {
    expect(
      chainProblems(
        ".a { composes: floating from './surface.module.css'; }\n.b { composes: a from './x.module.css'; }"
      )
    ).toEqual([]);
  });

  it('does not stop on a loop of local composes', () => {
    expect(chainProblems('.a { composes: b; }\n.b { composes: a; }')).toEqual(
      []
    );
  });
});

describe('the repo', () => {
  it('has no class that relies on a local composed class for a `from` composes', () => {
    const problems = trackedFiles()
      .filter(file => file.endsWith('.module.css'))
      .flatMap(file =>
        chainProblems(readFileSync(join(root, file), 'utf8')).map(
          problem => `${file}: ${problem}`
        )
      );

    expect(problems).toEqual([]);
  });
});
