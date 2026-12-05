import { describe, expect, it } from 'vitest';

import {
  foreignLocalReads,
  localProblems,
  localValues,
} from '@ks/lib/design/local.mts';

const lines = (...rows: string[]) => `.a {\n${rows.join('\n')}\n}\n`;

// NFR-05
describe('foreignLocalReads', () => {
  const owner = {
    css: lines('  --box-height: 28px; /* local: shape */'),
    file: 'A.module.css',
  };

  it('fails a read of a local value that another file sets', () => {
    expect(
      foreignLocalReads([
        owner,
        {
          css: lines('  gap: 1px;', '  height: var(--box-height);'),
          file: 'B.module.css',
        },
      ])
    ).toEqual([
      'B.module.css:3: var(--box-height) reads a local value of A.module.css: set --box-height here or use a token',
    ]);
  });

  it('reads a value that starts on a later line of a multi-line declaration', () => {
    expect(
      foreignLocalReads([
        owner,
        {
          css: lines('  margin:', '    1px', '    var(--box-height);'),
          file: 'B.module.css',
        },
      ])
    ).toEqual([
      'B.module.css:4: var(--box-height) reads a local value of A.module.css: set --box-height here or use a token',
    ]);
  });

  it('passes a file that sets the name itself, and the file that owns it', () => {
    expect(
      foreignLocalReads([
        owner,
        {
          css: lines('  --box-height: 28px;', '  height: var(--box-height);'),
          file: 'B.module.css',
        },
        {
          css: lines('  height: var(--box-height);'),
          file: 'A.module.css',
        },
      ])
    ).toEqual([]);
  });

  it('passes a read of a name that no file holds as a local value', () => {
    expect(
      foreignLocalReads([
        owner,
        { css: lines('  gap: var(--space-8);'), file: 'B.module.css' },
      ])
    ).toEqual([]);
  });
});

describe('localValues', () => {
  it.each(['shape', 'nudge', 'drawing'])('reads the reason %s', reason => {
    expect(
      localValues(lines(`  --thumb: 28px; /* local: ${reason} */`))
    ).toEqual([{ line: 2, name: '--thumb', reason, value: '28px' }]);
  });

  it('skips a line with no local comment', () => {
    expect(localValues(lines('  --thumb: 26px;', '  gap: 7px;'))).toEqual([]);
  });

  it('skips a local comment off a custom property', () => {
    expect(localValues(lines('  gap: 7px; /* local: shape */'))).toEqual([]);
  });
});

describe('localProblems', () => {
  it('passes the reason shape on the grid', () => {
    expect(
      localProblems(
        lines('  --a: 28px; /* local: shape */', '  width: var(--a);')
      )
    ).toEqual([]);
  });

  it('passes the reason drawing with any value', () => {
    expect(
      localProblems(
        lines('  --a: 3.5px; /* local: drawing */', '  stroke-width: var(--a);')
      )
    ).toEqual([]);
  });

  it('fails with no reason, and names the line', () => {
    expect(
      localProblems(lines('  --a: 1px;', '  --b: 2px; /* local: */'))
    ).toEqual([{ line: 3, text: 'The local: comment has no reason' }]);
  });

  it.each(['misc', 'frame', 'floor'])('fails the reason %s', reason => {
    expect(localProblems(lines(`  --a: 4px; /* local: ${reason} */`))).toEqual([
      {
        line: 2,
        text: `The local: reason "${reason}" is not listed: use shape, nudge or drawing`,
      },
    ]);
  });

  it('fails on a line that is not a custom property', () => {
    expect(localProblems(lines('  gap: 7px; /* local: shape */'))).toEqual([
      { line: 2, text: 'The local: comment is not on a custom property' },
    ]);
  });

  // NFR-05, NFR-06
  it.each([
    ['60ch', 'shape'],
    ['2vh', 'nudge'],
    ['3', 'shape'],
  ])('fails a local value of %s under %s', (value, reason) => {
    expect(
      localProblems(lines(`  --a: ${value}; /* local: ${reason} */`))
    ).toEqual([
      expect.objectContaining({
        line: 2,
        text: expect.stringContaining(
          `The local value --a is ${value}, off the form of ${reason}`
        ),
      }),
    ]);
  });

  // NFR-05, NFR-06
  it('reads a font shorthand as a size, and as a line after the slash', () => {
    expect(
      localProblems(
        lines(
          '  --a: 14px; /* local: drawing */',
          '  font: 600 var(--a) Inter;'
        )
      )
    ).toEqual([]);
    expect(
      localProblems(
        lines(
          '  --a: 22px; /* local: drawing */',
          '  font: 600 14px/var(--a) Inter;'
        )
      )
    ).toEqual([
      {
        line: 2,
        text: 'The local value --a is read by line-height, outside the properties of drawing: use a token',
      },
    ]);
    expect(
      localProblems(
        lines(
          '  --a: 14px; /* local: drawing */',
          '  font: 600 var(--a)/22px Inter;'
        )
      )
    ).toEqual([]);
    expect(
      localProblems(
        lines(
          '  --a: 14px; /* local: drawing */',
          '  font: 600 var(--s)/22px var(--a);'
        )
      )
    ).toEqual([]);
  });

  // NFR-05, NFR-06
  it('fails a shape off the 4px grid, and names the line', () => {
    expect(localProblems(lines('  --a: 26px; /* local: shape */'))).toEqual([
      {
        line: 2,
        text: 'The local value --a is 26px, off the form of shape (px on the 4px grid or em): use a token',
      },
    ]);
  });

  it('fails a rem shape', () => {
    expect(
      localProblems(lines('  --a: 2rem; /* local: shape */'))
    ).toHaveLength(1);
  });

  it('fails a nudge that is not 1px', () => {
    expect(localProblems(lines('  --a: 2px; /* local: nudge */'))).toEqual([
      expect.objectContaining({
        line: 2,
        text: expect.stringContaining('1px'),
      }),
    ]);
  });

  it('fails a px local value that only a spacing property reads, and names the line', () => {
    expect(
      localProblems(
        lines('  --a: 8px; /* local: shape */', '  padding: 0 var(--a);')
      )
    ).toEqual([
      {
        line: 2,
        text: 'The local value --a is a spacing value: use a space token',
      },
    ]);
  });

  it('fails a shape that a property outside its row reads', () => {
    expect(
      localProblems(
        lines('  --a: 8px; /* local: shape */', '  font-size: var(--a);')
      )
    ).toEqual([
      {
        line: 2,
        text: 'The local value --a is read by font-size, outside the properties of shape: use a token',
      },
    ]);
  });

  it('fails a shape that a size and a spacing property read', () => {
    expect(
      localProblems(
        lines(
          '  --a: 8px; /* local: shape */',
          '  left: var(--a);',
          '  width: var(--a);'
        )
      )
    ).toHaveLength(1);
  });

  it('follows a custom property to the properties that read it', () => {
    expect(
      localProblems(
        lines(
          '  --a: 8px; /* local: shape */',
          '  --b: calc(var(--a) + 4px);',
          '  margin: var(--b);'
        )
      )
    ).toEqual([expect.objectContaining({ line: 2 })]);
    expect(
      localProblems(
        lines(
          '  --a: 8px; /* local: shape */',
          '  --b: calc(var(--a) + 4px);',
          '  width: var(--b);'
        )
      )
    ).toEqual([]);
  });

  it('stops at two custom properties that read each other', () => {
    expect(
      localProblems(
        lines(
          '  --a: 8px; /* local: shape */',
          '  --b: var(--a) var(--c);',
          '  --c: var(--b);',
          '  height: var(--c);'
        )
      )
    ).toEqual([]);
  });

  it('passes a 1px nudge that a spacing property reads', () => {
    expect(
      localProblems(
        lines('  --a: 1px; /* local: nudge */', '  margin-top: var(--a);')
      )
    ).toEqual([]);
  });

  it('passes an em local value that a spacing property reads', () => {
    expect(
      localProblems(
        lines('  --a: 1em; /* local: shape */', '  padding-block: var(--a);')
      )
    ).toEqual([]);
  });

  // NFR-05
  it('fails an em local value other than 1em that a spacing property reads', () => {
    expect(
      localProblems(
        lines('  --x: 0.5em; /* local: shape */', '  padding: var(--x);')
      )
    ).toEqual([
      {
        line: 2,
        text: 'The local value --x is a spacing value: use a space token',
      },
    ]);
  });

  it('passes a local value that no property reads', () => {
    expect(
      localProblems(
        lines('  --a: 8px; /* local: shape */', '  gap: var(--ab);')
      )
    ).toEqual([]);
  });

  it('passes a file with no comment', () => {
    expect(localProblems(lines('  gap: 7px;'))).toEqual([]);
  });
});
