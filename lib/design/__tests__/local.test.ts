import { describe, expect, it } from 'vitest';

import {
  listedReasons,
  localProblems,
  localValues,
  REASONS,
} from '@ks/lib/design/local.mts';

const lines = (...rows: string[]) => `.a {\n${rows.join('\n')}\n}\n`;

describe('REASONS', () => {
  it('lists shape, nudge, drawing and frame', () => {
    expect(REASONS).toEqual(['shape', 'nudge', 'drawing', 'frame']);
  });
});

describe('listedReasons', () => {
  it('joins the reasons for a message', () => {
    expect(listedReasons()).toBe('shape, nudge, drawing or frame');
  });
});

describe('localValues', () => {
  it.each(REASONS)('reads the reason %s', reason => {
    expect(
      localValues(lines(`  --thumb: 26px; /* local: ${reason} */`))
    ).toEqual([{ line: 2, name: '--thumb', reason, value: '26px' }]);
  });

  it('skips a line with no local comment', () => {
    expect(localValues(lines('  --thumb: 26px;', '  gap: 7px;'))).toEqual([]);
  });

  it('skips a local comment off a custom property', () => {
    expect(localValues(lines('  gap: 7px; /* local: shape */'))).toEqual([]);
  });
});

describe('localProblems', () => {
  it.each(REASONS)('passes the reason %s', reason => {
    expect(
      localProblems(lines(`  --thumb: 26px; /* local: ${reason} */`))
    ).toEqual([]);
  });

  it('fails with no reason, and names the line', () => {
    expect(
      localProblems(lines('  --a: 1px;', '  --b: 2px; /* local: */'))
    ).toEqual([{ line: 3, text: 'The local: comment has no reason' }]);
  });

  it('fails with the reason misc', () => {
    expect(localProblems(lines('  --a: 1px; /* local: misc */'))).toEqual([
      {
        line: 2,
        text: 'The local: reason "misc" is not listed: use shape, nudge, drawing or frame',
      },
    ]);
  });

  it('fails on a line that is not a custom property', () => {
    expect(localProblems(lines('  gap: 7px; /* local: shape */'))).toEqual([
      { line: 2, text: 'The local: comment is not on a custom property' },
    ]);
  });

  it('fails on an own comment', () => {
    expect(localProblems(lines('  gap: 7px; /* own: odd */'))).toEqual([
      {
        line: 2,
        text: 'The own: comment is gone: use var(--token) or a local value',
      },
    ]);
  });

  // NFR-05, NFR-06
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

  it('fails a rem local value that outline-offset reads', () => {
    expect(
      localProblems(
        lines(
          '  --a: 0.5rem; /* local: shape */',
          '  outline-offset: var(--a);'
        )
      )
    ).toHaveLength(1);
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

  it('passes a local value that a size property also reads', () => {
    expect(
      localProblems(
        lines(
          '  --a: 8px; /* local: shape */',
          '  left: var(--a);',
          '  width: var(--a);'
        )
      )
    ).toEqual([]);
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
