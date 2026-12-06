import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { trackedFiles } from '@ks/scripts/__tests__/tracked';

const root = join(import.meta.dirname, '../../..');

type Rule = { body: string; selector: string };

const rulesOf = (css: string): Rule[] =>
  [
    ...css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/(?<![^{}])([^{}]+)\{([^{}]*)\}/g),
  ]
    .flatMap(([, selectors, body]) =>
      selectors
        .split(',')
        .map(selector => ({ body, selector: selector.trim() }))
    )
    .filter(({ selector }) => !selector.startsWith('@'));

/** The compounds of a selector: split at a combinator outside brackets and parentheses. */
const compounds = (selector: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let current = '';

  for (const char of selector.replace(/\s+/g, ' ')) {
    depth += Number('[('.includes(char)) - Number('])'.includes(char));

    if (char === ' ' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  return [...parts, current].filter(Boolean);
};

/** The selectors that `inner` sits under: each compound and each prefix before its last compound. */
const outers = (inner: string): string[] => {
  const parts = compounds(inner).slice(0, -1);

  return [...parts, ...parts.map((_, at) => parts.slice(0, at + 1).join(' '))];
};

const padsWith = (body: string, space: string): boolean =>
  [...body.matchAll(/(?:^|[;\s])padding(?:-[a-z]+)*\s*:([^;]*)/g)].some(
    ([, value]) => value.includes(`var(--space-${space})`)
  );

const hasPadding = (body: string): boolean => /(?:^|[;\s])padding/.test(body);

const radiusOf = (body: string): string | undefined =>
  /border-radius\s*:([^;]*)/.exec(body)?.[1];

/** One message for each nested part of `css` that the rule of the Surface rounding breaks. */
const nestingProblems = (css: string): string[] => {
  const rules = rulesOf(css);
  const calcs = rules.flatMap(({ body, selector }) =>
    [
      ...body.matchAll(
        /calc\(\s*var\(--radius-[\w-]+\)\s*-\s*var\(--space-([\w-]+)\)\s*\)/g
      ),
    ].map(([, space]) => ({ selector, space }))
  );
  const missing = calcs
    .filter(({ space }) => !rules.some(rule => padsWith(rule.body, space)))
    .map(
      ({ selector, space }) =>
        `${selector}: calc() takes --space-${space}, but no rule pads with it`
    );
  const plain = rules.flatMap(({ body, selector }) => {
    const radius = radiusOf(body);

    if (
      radius === undefined ||
      !radius.includes('var(--radius-') ||
      radius.includes('calc(')
    ) {
      return [];
    }

    return outers(selector).some(outer =>
      rules.some(
        rule =>
          rule.selector === outer &&
          radiusOf(rule.body)?.includes('var(--radius-') &&
          hasPadding(rule.body)
      )
    )
      ? [`${selector}: sits under a padded, rounded rule: use calc()`]
      : [];
  });

  return [...missing, ...plain];
};

// NFR-06 (SC.14): a nested part takes the outer rounding minus the gap.
describe('nestingProblems', () => {
  it('passes a calc() that a rule pads with', () => {
    expect(
      nestingProblems(
        '.a { padding: var(--space-inset-2xs); border-radius: var(--radius-panel); }\n.a .b { border-radius: calc(var(--radius-panel) - var(--space-inset-2xs)); }'
      )
    ).toEqual([]);
  });

  it('fails a calc() that no rule pads with', () => {
    expect(
      nestingProblems(
        '.a { padding: var(--space-8); }\n.b { border-radius: calc(var(--radius-panel) - var(--space-inset-2xs)); }'
      )
    ).toEqual(['.b: calc() takes --space-inset-2xs, but no rule pads with it']);
  });

  it('fails a plain radius under a padded, rounded rule', () => {
    expect(
      nestingProblems(
        ".panel { padding-inline: var(--space-8); border-radius: var(--radius-panel); }\n.panel .head [role='tab'] { border-radius: var(--radius-control); }"
      )
    ).toEqual([
      ".panel .head [role='tab']: sits under a padded, rounded rule: use calc()",
    ]);
  });

  it('reads the radius of each rule that repeats a selector', () => {
    expect(
      nestingProblems(
        '.panel { padding: var(--space-8); border-radius: var(--radius-panel); }\n.panel .tab { color: red; }\n.panel .tab { border-radius: var(--radius-control); }'
      )
    ).toEqual(['.panel .tab: sits under a padded, rounded rule: use calc()']);
  });

  it('passes a plain radius under a rule with no padding or no radius', () => {
    expect(
      nestingProblems(
        '.a { border-radius: var(--radius-panel); }\n.a .b { border-radius: var(--radius-control); }\n.c { padding: var(--space-8); }\n.c .d { border-radius: var(--radius-control); }'
      )
    ).toEqual([]);
  });
});

describe('the repo', () => {
  it('has no nested part with a wrong rounding', () => {
    const problems = trackedFiles()
      .filter(file => file.endsWith('.module.css'))
      .flatMap(file =>
        nestingProblems(readFileSync(join(root, file), 'utf8')).map(
          problem => `${file}: ${problem}`
        )
      );

    expect(problems).toEqual([]);
  });
});
