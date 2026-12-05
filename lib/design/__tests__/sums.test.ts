import { describe, expect, it } from 'vitest';

import type { DtcgTree, SumPart } from '@ks/lib/design/types.ts';

import { sumCss, sumOf, sumProblems, withSums } from '@ks/lib/design/sums.mts';

const PARTS: SumPart[] = [
  { token: '{type.control.line}' },
  { times: 2, token: '{space.inset.xs}' },
  { times: 2, token: '{border.hairline}' },
];

const sum = (value: unknown, parts: SumPart[] = PARTS) => ({
  $extensions: { kinscape: { sum: parts } },
  $type: 'dimension',
  $value: value,
});

const px = (value: number) => ({ unit: 'px', value });

const tree = (value: unknown = px(1)): DtcgTree => ({
  border: { hairline: { $type: 'dimension', $value: px(1) } },
  size: { 'control-medium': sum(value) },
  space: {
    inset: { xs: { $type: 'dimension', $value: { unit: 'rem', value: 0.5 } } },
  },
  type: {
    control: {
      line: { $type: 'dimension', $value: { unit: 'rem', value: 1.5 } },
    },
  },
});

const sizeOf = (written: DtcgTree, name: string) =>
  (written.size as DtcgTree)[name];

// NFR-05, NFR-06
describe('sum tokens', () => {
  it('reads the parts of a sum token', () => {
    expect(sumOf({ ...sum(1), path: ['size', 'x'] })).toEqual(PARTS);
    expect(sumOf({ $value: 1, path: ['size', 'y'] })).toBeUndefined();
  });

  it('writes the sum as a calc() of var() names, with times 1 left out', () => {
    expect(sumCss(PARTS)).toBe(
      'calc(var(--type-control-line) + 2 * var(--space-inset-xs) + 2 * var(--border-hairline))'
    );
    expect(sumCss([{ times: 1, token: '{border.hairline}' }])).toBe(
      'calc(var(--border-hairline))'
    );
  });

  it('writes the px sum at a 16px root: 24 + 2 × 8 + 2 × 1 = 42', () => {
    const written = withSums(tree());

    expect(sizeOf(written, 'control-medium')).toHaveProperty('$value', px(42));
    expect(sumProblems(written)).toEqual([]);
  });

  it('gives a part that is itself a sum its own sum, in any file order', () => {
    const nested = tree();
    const size = nested.size as DtcgTree;

    // `outer` comes before the sum it names, and its `$value` is stale.
    nested.size = {
      outer: sum(px(1), [
        { token: '{size.control-medium}' },
        { times: 3, token: '{border.hairline}' },
      ]),
      ...size,
    };

    const written = withSums(nested);

    expect(sizeOf(written, 'outer')).toHaveProperty('$value', px(45));
    expect(sizeOf(written, 'control-medium')).toHaveProperty('$value', px(42));
  });

  it('follows a part that refers to another token', () => {
    const refers = tree();

    (refers.size as DtcgTree).same = {
      $type: 'dimension',
      $value: '{border.hairline}',
    };
    (refers.size as DtcgTree)['control-medium'] = sum(px(1), [
      { times: 4, token: '{size.same}' },
    ]);

    expect(sizeOf(withSums(refers), 'control-medium')).toHaveProperty(
      '$value',
      px(4)
    );
  });

  it('names a stale $value', () => {
    expect(sumProblems(tree())).toEqual([
      'size.control-medium: $value is 1px, the parts give 42px',
    ]);
  });

  it('names a part that refers to no token', () => {
    const broken = tree();

    (broken.size as DtcgTree)['control-medium'] = sum(px(1), [
      ...PARTS.slice(0, 1),
      { token: '{space.inset.nope}' },
    ]);

    expect(sumProblems(broken)).toEqual([
      'size.control-medium: Unknown token reference {space.inset.nope}',
    ]);
    expect(() => withSums(broken)).toThrow('space.inset.nope');
  });

  it('names the path of a sum that reaches itself', () => {
    const cycle = tree();

    (cycle.size as DtcgTree).a = sum(px(1), [{ token: '{size.b}' }]);
    (cycle.size as DtcgTree).b = sum(px(1), [{ token: '{size.a}' }]);

    expect(() => withSums(cycle)).toThrow(
      'Token sum cycle: size.a → size.b → size.a'
    );
    expect(sumProblems(cycle)).toContain(
      'size.a: Token sum cycle: size.a → size.b → size.a'
    );
  });

  it('names a sum that holds itself', () => {
    const cycle = tree();

    (cycle.size as DtcgTree).a = sum(px(1), [{ token: '{size.a}' }]);

    expect(() => withSums(cycle)).toThrow('Token sum cycle: size.a → size.a');
  });

  it('names a part whose path leaves the token file at a missing group', () => {
    const broken = tree();

    (broken.size as DtcgTree)['control-medium'] = sum(px(1), [
      { token: '{nope.deeper}' },
    ]);

    expect(sumProblems(broken)).toEqual([
      'size.control-medium: Unknown token reference {nope.deeper}',
    ]);
  });
});
