import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { repeatedStrings } from '@ks/lib/design/components-text.mts';
import { DESIGN_FILES, designSections } from '@ks/lib/design/system.mts';
import { readSources, TEST_FILE } from '@ks/scripts/sources.mts';

const bullet = (quoted: string) => `- **Dialog:** a button ${quoted} ends it.`;

describe('repeatedStrings', () => {
  it('flags a whole string literal that a file holds', () => {
    expect(
      repeatedStrings([bullet('"Add a name"')], {
        'app/A.ts': "export const label = 'Add a name';\n",
      })
    ).toEqual([
      'The bullet "Dialog" quotes "Add a name", which app/A.ts:1 holds. Delete the string. Name the file that holds the copy.',
    ]);
  });

  it('flags JSX text, also over several lines, and names its line', () => {
    expect(
      repeatedStrings([bullet('"Add a name"')], {
        'app/A.tsx':
          'export const A = () => (\n  <p>\n    Add a\n    name\n  </p>\n);\n',
      })
    ).toEqual([expect.stringContaining('app/A.tsx:3 holds')]);
  });

  it('flags a template literal with no substitution', () => {
    expect(
      repeatedStrings([bullet('"Add a name"')], {
        'lib/a.mts': 'export const label = `Add a name`;\n',
      })
    ).toHaveLength(1);
  });

  it('reads curly quotes and the bold name of a bullet with no colon', () => {
    expect(
      repeatedStrings(['- **Segmented control** (a, b): “Add a name”'], {
        'app/A.ts': 'export const label = "Add a name";\n',
      })
    ).toEqual([expect.stringContaining('The bullet "Segmented control"')]);
  });

  it('names the first file that holds the string', () => {
    expect(
      repeatedStrings([bullet('"Add a name"')], {
        'app/A.ts': 'export const a = "Add a name";\n',
        'app/B.ts': 'export const b = "Add a name";\n',
      })
    ).toEqual([expect.stringContaining('app/A.ts:1 holds')]);
  });

  it('flags each bullet and each string', () => {
    expect(
      repeatedStrings(
        [bullet('"Add a name" and "Save the page"'), bullet('"Add a name"')],
        {
          'app/A.ts': 'export const a = ["Add a name", "Save the page"];\n',
        }
      )
    ).toHaveLength(3);
  });

  it.each([
    ['a comment', '// Add a name\n/* Add a name */\n'],
    ['a longer string', "export const a = 'Add a name now';\n"],
    ['a template with a substitution', 'export const a = `${n} Add a name`;\n'],
    ['fewer than 3 words', "export const a = 'Try again';\n"],
  ])('passes %s', (_, text) => {
    expect(
      repeatedStrings([bullet('"Add a name"'), bullet('"Try again"')], {
        'app/A.ts': text,
      })
    ).toEqual([]);
  });

  it('passes a quoted string of fewer than 3 words', () => {
    expect(
      repeatedStrings([bullet('"Edit"')], {
        'app/A.ts': "export const a = 'Edit';\n",
      })
    ).toEqual([]);
  });
});

describe('the Components bullets of the design files', () => {
  const bullets = designSections(
    DESIGN_FILES.map(file => readFileSync(file, 'utf8'))
  )
    .filter(section => section.startsWith('## Components\n'))
    .flatMap(section => section.split('\n'))
    .filter(line => line.startsWith('- **'));
  const files = Object.fromEntries(
    Object.entries(readSources(['app', 'features', 'lib'])).filter(
      ([path]) => !TEST_FILE.test(path) && !path.startsWith('lib/design/')
    )
  );

  it('reads bullets and source files', () => {
    expect(bullets.length).toBeGreaterThan(50);
    expect(Object.keys(files).length).toBeGreaterThan(100);
  });

  // C1525: the code is the one home of an exact string.
  it('quotes no string of 3 or more words that the code holds', () => {
    expect(repeatedStrings(bullets, files)).toEqual([]);
  });
});
