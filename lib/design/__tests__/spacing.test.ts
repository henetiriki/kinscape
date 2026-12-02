import { describe, expect, it } from 'vitest';

import { spacingTokenProblems } from '@ks/lib/design/spacing.mts';

const px = (value: number, description = 'A gap.') => ({
  $description: description,
  $type: 'dimension',
  $value: { unit: 'px', value },
});

// NFR-05, NFR-06
describe('spacingTokenProblems', () => {
  it.each([
    'gap',
    'top',
    'bottom',
    'left',
    'right',
    'inset',
    'offset',
    'lift',
    'pane-x',
    'pane-y',
  ])('fails a typed px token that ends in %s', ending => {
    expect(
      spacingTokenProblems({ layout: { [`a-${ending}`]: px(14) } })
    ).toEqual([
      expect.stringContaining(`layout.a-${ending} is a spacing token`),
    ]);
  });

  it.each(['size', 'layout', 'focus', 'motion'])(
    'reads the group %s',
    group => {
      expect(
        spacingTokenProblems({ [group]: { 'a-gap': px(14) } })
      ).toHaveLength(1);
    }
  );

  it('passes a reference', () => {
    expect(
      spacingTokenProblems({
        layout: {
          'a-gap': { $type: 'dimension', $value: '{space.inset.m}' },
        },
      })
    ).toEqual([]);
  });

  it('passes a sum', () => {
    expect(
      spacingTokenProblems({
        layout: {
          'a-lift': {
            ...px(52),
            $extensions: { kinscape: { sum: [{ token: '{size.touch}' }] } },
          },
        },
      })
    ).toEqual([]);
  });

  it('passes a 1px nudge', () => {
    expect(
      spacingTokenProblems({
        motion: { 'press-offset': px(1, 'A nudge: no space step fits.') },
      })
    ).toEqual([]);
  });

  it('passes a 2px nudge, whose form the typed check reads', () => {
    expect(
      spacingTokenProblems({
        motion: { 'press-offset': px(2, 'A nudge: no space step fits.') },
      })
    ).toEqual([]);
  });

  it('fails a nudge in rem, which the typed check does not read', () => {
    expect(
      spacingTokenProblems({
        motion: {
          'press-offset': {
            $description: 'A nudge: no space step fits.',
            $type: 'dimension',
            $value: { unit: 'rem', value: 0.25 },
          },
        },
      })
    ).toEqual([expect.stringContaining('motion.press-offset')]);
  });

  it('fails a 1px token with no nudge note', () => {
    expect(
      spacingTokenProblems({ motion: { 'press-offset': px(1) } })
    ).toHaveLength(1);
  });

  it('passes a typed px token that is no spacing name', () => {
    expect(spacingTokenProblems({ layout: { 'a-width': px(14) } })).toEqual([]);
  });

  it('passes a token of another group', () => {
    expect(spacingTokenProblems({ map: { 'a-gap': px(14) } })).toEqual([]);
  });

  it('passes a tree with no group', () => {
    expect(spacingTokenProblems({})).toEqual([]);
  });
});
