import { describe, expect, it } from 'vitest';

import { typedLabels } from '@ks/lib/design/reasons.mts';
import { typedDimensions, typedTokenProblems } from '@ks/lib/design/typed.mts';

const px = (value: number, description?: string) => ({
  ...(description === undefined ? {} : { $description: description }),
  $type: 'dimension',
  $value: { unit: 'px', value },
});

// NFR-05, NFR-06
describe('typedTokenProblems', () => {
  it('lists the 4 reason labels', () => {
    expect(typedLabels()).toEqual([
      'A shape:',
      'A nudge:',
      'A drawing:',
      'A floor:',
    ]);
  });

  it.each(['size', 'layout'])(
    'fails a typed px %s token with no description, and names it',
    group => {
      expect(typedTokenProblems({ [group]: { 'a-width': px(14) } })).toEqual([
        expect.stringContaining(`${group}.a-width`),
      ]);
    }
  );

  it('fails a typed px token with a description that has no reason label', () => {
    expect(
      typedTokenProblems({ size: { 'a-width': px(14, 'Width of a box.') } })
    ).toEqual([expect.stringContaining('size.a-width')]);
  });

  it('fails a typed px token with an unknown label', () => {
    expect(
      typedTokenProblems({ size: { 'a-width': px(14, 'A guess: it fits.') } })
    ).toHaveLength(1);
  });

  it('fails a label that is not at the start', () => {
    expect(
      typedTokenProblems({ size: { 'a-width': px(14, 'Width. A shape: it.') } })
    ).toHaveLength(1);
  });

  it('fails a nested token and names its whole path', () => {
    expect(
      typedTokenProblems({ layout: { 'sign-in': { form: px(360) } } })
    ).toEqual([expect.stringContaining('layout.sign-in.form')]);
  });

  it('names each failing token in its own message', () => {
    expect(
      typedTokenProblems({
        layout: { 'a-width': px(1), 'b-width': px(2) },
        size: { 'c-width': px(3) },
      })
    ).toHaveLength(3);
  });

  it.each(typedLabels())(
    'passes a typed px token on its form that starts with "%s"',
    reason => {
      const value = reason === 'A nudge:' ? 1 : 16;

      expect(
        typedTokenProblems({
          size: { 'a-width': px(value, `${reason} the reason.`) },
        })
      ).toEqual([]);
    }
  );

  // NFR-05
  it('fails a "A shape:" token off the 4px grid, and names it', () => {
    expect(
      typedTokenProblems({ size: { 'a-width': px(14, 'A shape: a box.') } })
    ).toEqual([
      'size.a-width is a shape of 14px: a shape is px on the 4px grid or em',
    ]);
  });

  // NFR-05
  it('fails a 2px "A nudge:" token in size and in motion', () => {
    expect(
      typedTokenProblems({
        motion: { 'press-offset': px(2, 'A nudge: a press.') },
        size: { 'a-gap': px(2, 'A nudge: a gap.') },
      })
    ).toEqual([
      'size.a-gap is a nudge of 2px: a nudge is 1px',
      'motion.press-offset is a nudge of 2px: a nudge is 1px',
    ]);
  });

  it('passes a 1px "A nudge:" token in motion', () => {
    expect(
      typedTokenProblems({
        motion: { 'press-offset': px(1, 'A nudge: a press.') },
      })
    ).toEqual([]);
  });

  it('passes a typed px token in focus and motion with no label', () => {
    expect(
      typedTokenProblems({
        focus: { width: px(2) },
        motion: { 'rise-offset': px(6) },
      })
    ).toEqual([]);
  });

  it('passes a reference', () => {
    expect(
      typedTokenProblems({
        size: {
          'a-width': { $type: 'dimension', $value: '{scale.length.300}' },
        },
      })
    ).toEqual([]);
  });

  it('passes a sum', () => {
    expect(
      typedTokenProblems({
        layout: {
          'a-width': {
            ...px(352),
            $extensions: { kinscape: { sum: [{ token: '{size.panel}' }] } },
          },
        },
      })
    ).toEqual([]);
  });

  it('passes a typed rem token', () => {
    expect(
      typedTokenProblems({
        size: {
          'a-width': {
            $type: 'dimension',
            $value: { unit: 'rem', value: 2 },
          },
        },
      })
    ).toEqual([]);
  });

  it('passes a token of another type', () => {
    expect(
      typedTokenProblems({
        size: { 'a-time': { $type: 'duration', $value: 'x' } },
      })
    ).toEqual([]);
  });

  it('passes a typed px token outside size and layout', () => {
    expect(
      typedTokenProblems({
        radius: { small: px(4) },
        space: { gap: { m: px(16) } },
      })
    ).toEqual([]);
  });
});

// NFR-05, NFR-06
describe('typedDimensions', () => {
  it('lists each dimension token of the groups with no reference and no sum, and nothing else', () => {
    const tree = {
      focus: { offset: px(2) },
      layout: {
        'a-ref': { $type: 'dimension', $value: '{scale.length.300}' },
        'a-sum': {
          ...px(8),
          $extensions: { kinscape: { sum: [{ token: '{size.panel}' }] } },
        },
        'a-time': { $type: 'duration', $value: 'x' },
        nested: { 'a-width': px(7) },
      },
      size: { 'a-width': px(14) },
    };

    expect(
      typedDimensions(tree, ['size', 'layout']).map(({ path }) =>
        path.join('.')
      )
    ).toEqual(['size.a-width', 'layout.nested.a-width']);
    expect(
      typedDimensions(tree, ['focus']).map(({ path }) => path.join('.'))
    ).toEqual(['focus.offset']);
  });

  it('skips a group that the tree lacks', () => {
    expect(typedDimensions({}, ['size'])).toEqual([]);
  });
});
