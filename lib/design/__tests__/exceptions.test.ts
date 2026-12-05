import { describe, expect, it } from 'vitest';

import {
  boardLines,
  localLines,
  typedLines,
} from '@ks/lib/design/exceptions.mts';

// NFR-05
describe('localLines', () => {
  it('prints the file, line, name, value and reason', () => {
    expect(
      localLines(
        'a.module.css',
        '.a {\n  --thumb: 28px; /* local: shape */\n}\n'
      )
    ).toEqual(['a.module.css:2: --thumb 28px (shape)']);
  });
});

// NFR-05
describe('typedLines', () => {
  const dimension = (value: number, $description?: string) => ({
    $description,
    $type: 'dimension',
    $value: { unit: 'px', value },
  });

  it('prints each token with a label or a "no step fits" reason', () => {
    expect(
      typedLines({
        motion: {
          read: {
            $description: 'A reading time: no step fits.',
            $type: 'duration',
            $value: { unit: 'ms', value: 600 },
          },
        },
        size: {
          plain: dimension(8, 'Grid of 4px, step 2.'),
          touch: dimension(44, 'A floor: a touch target.'),
          unlabelled: dimension(9),
        },
      })
    ).toEqual([
      'motion.read: 600ms (A reading time: no step fits.)',
      'size.touch: 44px (A floor: a touch target.)',
    ]);
  });

  it('prints a reference token as its path', () => {
    expect(
      typedLines({
        a: {
          $description: 'A floor: a touch target.',
          $type: 'dimension',
          $value: '{size.x}',
        },
      })
    ).toEqual(['a: {size.x} (A floor: a touch target.)']);
  });

  it('matches "no step fits" anywhere in the description', () => {
    expect(
      typedLines({ a: dimension(3, 'Here no step fits the grid.') })
    ).toEqual(['a: 3px (Here no step fits the grid.)']);
  });
});

// NFR-05
describe('boardLines', () => {
  it('reads the style of the tag of a data-own="…" mark', () => {
    expect(
      boardLines(
        'A.dc.html',
        '<p>x</p>\n<div class="a"\n  data-own="shape"\n  style="width:  28px;\n padding: 8px">y</div>\n'
      )
    ).toEqual(['A.dc.html:3: div width: 28px; padding: 8px (shape)']);
  });

  it('prints an empty style for a mark with no style', () => {
    expect(boardLines('A.dc.html', '<i data-own="nudge"></i>')).toEqual([
      'A.dc.html:1: i  (nudge)',
    ]);
  });

  it("reads the style object of an 'data-own': '…' mark with a brace count", () => {
    const text =
      "const a = 1;\nconst x = h('div', { 'data-own': 'drawing', style: { left: `${P.x}px`, top: 0 } }, child);\n";

    expect(boardLines('A.dc.html', text)).toEqual([
      'A.dc.html:2: div { left: `${P.x}px`, top: 0 } (drawing)',
    ]);
  });

  it('finds the props object when the style comes before the mark', () => {
    expect(
      boardLines(
        'A.dc.html',
        "h('span', { style: { gap: 4 }, 'data-own': 'frame' })"
      )
    ).toEqual(['A.dc.html:1: span { gap: 4 } (frame)']);
  });

  it('prints an empty style for a props object with no style', () => {
    expect(
      boardLines('A.dc.html', "h('span', { 'data-own': 'frame' })")
    ).toEqual(['A.dc.html:1: span  (frame)']);
  });

  it('cuts the style to 60 characters', () => {
    const [line] = boardLines(
      'A.dc.html',
      `<div data-own="drawing" style="${'a: 1; '.repeat(20)}"></div>`
    );

    expect(line).toBe(
      `A.dc.html:1: div ${'a: 1; '.repeat(20).trim().slice(0, 60)} (drawing)`
    );
  });

  it('lists the marks of both forms in file order, and none for a file with no mark', () => {
    const text =
      "h('b', { 'data-own': 'frame' });\n<i data-own=\"shape\" style=\"gap: 4px\"></i>\n";

    expect(boardLines('A.dc.html', text)).toEqual([
      'A.dc.html:1: b  (frame)',
      'A.dc.html:2: i gap: 4px (shape)',
    ]);
    expect(boardLines('A.dc.html', '<p>none</p>')).toEqual([]);
  });

  it('prints no tag name for a mark outside a tag', () => {
    expect(boardLines('A.dc.html', 'x data-own="shape"')).toEqual([
      'A.dc.html:1:   (shape)',
    ]);
  });

  it('reads a mark with no enclosing braces, and props that never close', () => {
    expect(boardLines('A.dc.html', "'data-own': 'frame'")).toEqual([
      'A.dc.html:1:   (frame)',
    ]);
    expect(boardLines('A.dc.html', "h('i', { 'data-own': 'frame'")).toEqual([
      'A.dc.html:1: i  (frame)',
    ]);
  });

  it('ends the tag of a mark at the end of the text when it never closes', () => {
    expect(boardLines('A.dc.html', '<div data-own="shape"')).toEqual([
      'A.dc.html:1: div  (shape)',
    ]);
  });
});
