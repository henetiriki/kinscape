import { describe, expect, it } from 'vitest';

import {
  roundTo,
  scaleProblems,
  stepsOf,
  withSteps,
} from '@ks/lib/design/scales.mts';

type Tree = Record<string, unknown>;

const treeOf = (settings: Record<string, unknown>): Tree => ({
  scale: { space: { $extensions: { kinscape: settings } } },
});

const valuesOf = (settings: Record<string, unknown>): Record<string, number> =>
  Object.fromEntries(
    stepsOf('space', settings as Parameters<typeof stepsOf>[1]).map(
      ({ name, value }) => [name, value]
    )
  );

describe('roundTo', () => {
  it('rounds a halfway value up', () => {
    expect(roundTo(2.5, 1)).toBe(3);
    expect(roundTo(6, 4)).toBe(8);
  });

  it('rounds to the nearest multiple', () => {
    expect(roundTo(5, 4)).toBe(4);
    expect(roundTo(13.4, 1)).toBe(13);
  });

  it('rounds a product that floating point puts just below the half', () => {
    // 1.005 × 1000 is 1004.9999999999999 in floating point.
    expect(roundTo(1.005 * 1000, 1)).toBe(1005);
    expect(roundTo(0.15 * 10, 1)).toBe(2);
  });
});

describe('stepsOf', () => {
  it('builds a grid: unit 4, four steps', () => {
    expect(valuesOf({ grid: 4, mode: 'grid', steps: 4, unit: 'px' })).toEqual({
      '100': 4,
      '200': 8,
      '300': 12,
      '400': 16,
    });
  });

  it('builds a ratio: the base is step 400', () => {
    expect(
      valuesOf({
        above: 2,
        base: 16,
        below: 1,
        mode: 'ratio',
        ratio: 1.25,
        round: 1,
        unit: 'px',
      })
    ).toEqual({ '300': 13, '400': 16, '500': 20, '600': 25 });
  });

  // NFR-06
  it('raises a ratio step under min to min, names the floor and leaves a larger step', () => {
    const settings = {
      above: 2,
      base: 16,
      below: 2,
      min: 11,
      mode: 'ratio',
      ratio: 1.25,
      round: 1,
      unit: 'px',
    };

    expect(valuesOf(settings)).toEqual({
      '200': 11,
      '300': 13,
      '400': 16,
      '500': 20,
      '600': 25,
    });
    expect(
      stepsOf('text', settings as Parameters<typeof stepsOf>[1]).map(
        step => step.note
      )
    ).toEqual([
      'Base 16px, ratio 1.25 to the power -2, rounded to 1px, raised to the minimum 11px.',
      'Base 16px, ratio 1.25 to the power -1, rounded to 1px.',
      'Base 16px, ratio 1.25 to the power 0, rounded to 1px.',
      'Base 16px, ratio 1.25 to the power 1, rounded to 1px.',
      'Base 16px, ratio 1.25 to the power 2, rounded to 1px.',
    ]);
  });

  it('builds a hybrid: the ratio part continues from the last grid step', () => {
    expect(
      valuesOf({
        above: 2,
        grid: 4,
        limit: 16,
        mode: 'hybrid',
        ratio: 1.5,
        unit: 'px',
      })
    ).toEqual({
      '100': 4,
      '200': 8,
      '300': 12,
      '400': 16,
      '500': 24,
      '600': 36,
    });
  });

  it('starts the ratio part of a hybrid at the last grid step when limit is no multiple of grid', () => {
    expect(
      valuesOf({
        above: 1,
        grid: 4,
        limit: 14,
        mode: 'hybrid',
        ratio: 1.5,
        unit: 'px',
      })
    ).toEqual({ '100': 4, '200': 8, '300': 12, '400': 16, '500': 24 });
  });

  it('fails on a ratio with four steps below the base, and names the scale', () => {
    expect(() =>
      valuesOf({
        above: 0,
        base: 16,
        below: 4,
        mode: 'ratio',
        ratio: 1.25,
        round: 1,
        unit: 'px',
      })
    ).toThrow('scale.space: the settings give a step below 100');
  });

  it('fails on a mode that it does not know, and names the scale', () => {
    expect(() => valuesOf({ mode: 'fibonacci', unit: 'px' })).toThrow(
      'scale.space: unknown mode "fibonacci"'
    );
  });
});

// NFR-06
describe('a derived group', () => {
  const text = {
    above: 1,
    base: 16,
    below: 1,
    mode: 'ratio',
    ratio: 1.25,
    round: 1,
    unit: 'rem',
  };
  const derived = (ratio: number, from = 'text') => ({
    from,
    mode: 'derived',
    ratio,
    round: 4,
    unit: 'rem',
  });
  const treeWith = (line: Record<string, unknown>): Tree => ({
    scale: {
      line: { $extensions: { kinscape: line } },
      text: { $extensions: { kinscape: text } },
    },
  });
  const lineSteps = (line: Record<string, unknown>) =>
    (
      withSteps(treeWith(line)) as {
        scale: { line: Record<string, { $value: { value: number } }> };
      }
    ).scale.line;

  it('writes each step of its from group times the ratio, rounded', () => {
    // Text steps 300, 400, 500 are 13, 16 and 20px.
    const steps = lineSteps(derived(1.5));

    expect(
      Object.fromEntries(
        Object.entries(steps)
          .filter(([key]) => !key.startsWith('$'))
          .map(([key, step]) => [key, step.$value.value * 16])
      )
    ).toEqual({ '300': 20, '400': 24, '500': 32 });
  });

  it('rounds a halfway value to the larger multiple', () => {
    // 13 × 1.5 = 19.5 rounds to 20; 20 × 1.5 = 30 is halfway between 28 and 32.
    expect(lineSteps(derived(1.5))['500'].$value.value * 16).toBe(32);
  });

  it('throws, naming the group, on a from group that is missing', () => {
    expect(() => withSteps(treeWith(derived(1.5, 'nope')))).toThrow(
      'scale.line: the from group "nope" has no settings'
    );
  });

  it('throws, naming the group, on a from group that is derived', () => {
    expect(() => withSteps(treeWith(derived(1.5, 'line')))).toThrow(
      'scale.line: the from group "line" is derived, so it cannot be a source'
    );
    expect(() =>
      withSteps({
        scale: {
          heading: { $extensions: { kinscape: derived(1.25, 'line') } },
          line: { $extensions: { kinscape: derived(1.5, 'heading') } },
        },
      })
    ).toThrow('is derived, so it cannot be a source');
  });

  it('throws on a call with no tree to find the from group in', () => {
    expect(() =>
      stepsOf('line', derived(1.5) as Parameters<typeof stepsOf>[1])
    ).toThrow('scale.line: the from group "text" has no settings');
    expect(() =>
      stepsOf('line', derived(1.5) as Parameters<typeof stepsOf>[1], {})
    ).toThrow('scale.line: the from group "text" has no settings');
  });

  it('is empty of problems when the steps match', () => {
    expect(scaleProblems(withSteps(treeWith(derived(1.25))))).toEqual([]);
  });
});

describe('withSteps', () => {
  it('writes a token for each step, with its type and a note', () => {
    const out = withSteps(
      treeOf({ grid: 4, mode: 'grid', steps: 2, unit: 'px' })
    ) as { scale: { space: Tree } };

    expect(out.scale.space['100']).toEqual({
      $description: 'Grid of 4px, step 1.',
      $type: 'dimension',
      $value: { unit: 'px', value: 4 },
    });
    expect(Object.keys(out.scale.space).toSorted()).toEqual([
      '$extensions',
      '100',
      '200',
    ]);
  });

  it('gives a duration step the type duration', () => {
    const out = withSteps(
      treeOf({ grid: 120, mode: 'grid', steps: 1, unit: 'ms' })
    ) as { scale: { space: Record<string, Tree> } };

    expect(out.scale.space['100']).toMatchObject({
      $type: 'duration',
      $value: { unit: 'ms', value: 120 },
    });
  });

  // NFR-05, NFR-06
  it('writes a rem group as px ÷ 16, in each mode', () => {
    const values = (settings: Record<string, unknown>) =>
      Object.values(
        (
          withSteps(treeOf(settings)) as {
            scale: { space: Record<string, Tree> };
          }
        ).scale.space
      )
        .filter(step => '$value' in step)
        .map(step => step.$value);

    expect(values({ grid: 4, mode: 'grid', steps: 2, unit: 'rem' })).toEqual([
      { unit: 'rem', value: 0.25 },
      { unit: 'rem', value: 0.5 },
    ]);
    expect(
      values({
        above: 1,
        grid: 4,
        limit: 4,
        mode: 'hybrid',
        ratio: 4,
        unit: 'rem',
      })
    ).toEqual([
      { unit: 'rem', value: 0.25 },
      { unit: 'rem', value: 1 },
    ]);
    expect(
      values({
        above: 1,
        base: 16,
        below: 0,
        mode: 'ratio',
        ratio: 1.5,
        round: 1,
        unit: 'rem',
      })
    ).toEqual([
      { unit: 'rem', value: 1 },
      { unit: 'rem', value: 1.5 },
    ]);
  });

  // NFR-05, NFR-06
  it('names the px input in the note of a rem step', () => {
    const out = withSteps(
      treeOf({ grid: 4, mode: 'grid', steps: 1, unit: 'rem' })
    ) as { scale: { space: Record<string, Tree> } };

    expect(out.scale.space['100'].$description).toBe('Grid of 4px, step 1.');
  });

  it('replaces a step that a hand edit changed', () => {
    const tree = withSteps(
      treeOf({ grid: 4, mode: 'grid', steps: 1, unit: 'px' })
    ) as { scale: { space: Tree } };

    tree.scale.space['100'] = { $type: 'dimension', $value: 'x' };

    expect(withSteps(tree)).not.toEqual(tree);
    expect(scaleProblems(withSteps(tree))).toEqual([]);
  });

  it('describes a ratio and a hybrid step', () => {
    const ratio = withSteps(
      treeOf({
        above: 0,
        base: 16,
        below: 0,
        mode: 'ratio',
        ratio: 1.25,
        round: 1,
        unit: 'px',
      })
    ) as { scale: { space: Record<string, Tree> } };
    const hybrid = withSteps(
      treeOf({
        above: 1,
        grid: 4,
        limit: 4,
        mode: 'hybrid',
        ratio: 1.5,
        unit: 'px',
      })
    ) as { scale: { space: Record<string, Tree> } };

    expect(ratio.scale.space['400'].$description).toBe(
      'Base 16px, ratio 1.25 to the power 0, rounded to 1px.'
    );
    expect(hybrid.scale.space['100'].$description).toBe('Grid of 4px, step 1.');
    expect(hybrid.scale.space['200'].$description).toBe(
      'Ratio 1.5 from 4px, rounded to 4px, step 1.'
    );
  });

  // NFR-06
  it('writes a grid with no unit as bare fontWeight steps', () => {
    const out = withSteps(treeOf({ grid: 100, mode: 'grid', steps: 2 })) as {
      scale: { space: Record<string, Tree> };
    };

    expect(out.scale.space['100']).toEqual({
      $description: 'Grid of 100, step 1.',
      $type: 'fontWeight',
      $value: 100,
    });
    expect(out.scale.space['200'].$value).toBe(200);
  });

  // NFR-06
  it('writes the same steps with or without a blur setting', () => {
    const settings = {
      above: 1,
      base: 4,
      below: 0,
      mode: 'ratio',
      ratio: 2,
      round: 1,
      unit: 'px',
    };

    const steps = (extra: Record<string, unknown>) =>
      Object.keys(
        (
          withSteps(treeOf({ ...settings, ...extra })) as {
            scale: { space: Tree };
          }
        ).scale.space
      ).toSorted();

    expect(steps({ blur: 3 })).toEqual(steps({}));
  });

  it('leaves a group with no settings as it is', () => {
    const tree = { scale: { space: { '100': { $type: 'dimension' } } } };

    expect(withSteps(tree)).toEqual(tree);
  });

  it('leaves a tree with no scale group as it is', () => {
    expect(withSteps({ space: {} })).toEqual({ space: {} });
  });
});

describe('scaleProblems', () => {
  const built = (settings: Record<string, unknown>) =>
    withSteps(treeOf(settings)) as { scale: { space: Record<string, Tree> } };

  /** The problems of a grid with one step of 4px, after `change` sets fields of that step. */
  const problemsOfStep = (change: Tree) => {
    const tree = built({ grid: 4, mode: 'grid', steps: 1, unit: 'px' });

    tree.scale.space['100'] = { ...tree.scale.space['100'], ...change };

    return scaleProblems(tree);
  };

  it('is empty for steps that match their settings', () => {
    expect(
      scaleProblems(built({ grid: 4, mode: 'grid', steps: 3, unit: 'px' }))
    ).toEqual([]);
  });

  it('is empty for a tree with no scale group', () => {
    expect(scaleProblems({ space: {} })).toEqual([]);
  });

  it('names a step whose value differs', () => {
    const tree = built({ grid: 4, mode: 'grid', steps: 2, unit: 'px' });

    tree.scale.space['200'] = {
      ...tree.scale.space['200'],
      $value: { unit: 'px', value: 9 },
    };

    expect(scaleProblems(tree)).toEqual([
      'scale.space.200: is 9px, the settings give 8px',
    ]);
  });

  // NFR-05, NFR-06
  it('names a rem step that differs', () => {
    const tree = built({ grid: 4, mode: 'grid', steps: 2, unit: 'rem' });

    tree.scale.space['200'] = {
      ...tree.scale.space['200'],
      $value: { unit: 'rem', value: 0.6 },
    };

    expect(scaleProblems(tree)).toEqual([
      'scale.space.200: is 0.6rem, the settings give 0.5rem',
    ]);
  });

  it('writes a value that is not a dimension as JSON', () => {
    expect(problemsOfStep({ $value: '{scale.space.200}' })).toEqual([
      'scale.space.100: is "{scale.space.200}", the settings give 4px',
    ]);
  });

  it('names a step that the settings do not give', () => {
    const tree = built({ grid: 4, mode: 'grid', steps: 1, unit: 'px' });

    tree.scale.space['200'] = { $type: 'dimension', $value: 'x' };

    expect(scaleProblems(tree)).toEqual([
      'scale.space.200: is a step that the settings do not give',
    ]);
  });

  it('names a step that is missing', () => {
    const tree = built({ grid: 4, mode: 'grid', steps: 2, unit: 'px' });

    delete tree.scale.space['200'];

    expect(scaleProblems(tree)).toEqual([
      'scale.space.200: is missing, the settings give 8px',
    ]);
  });

  it('names a step with a changed note or type', () => {
    expect(problemsOfStep({ $description: 'x' })).toEqual([
      'scale.space.100: differs from what its settings write',
    ]);
  });

  it('names the scale when two steps are equal', () => {
    const tree = built({
      above: 1,
      base: 16,
      below: 0,
      mode: 'ratio',
      ratio: 1.1,
      round: 4,
      unit: 'px',
    });

    expect(scaleProblems(tree)).toEqual([
      'scale.space: steps 400 and 500 are both 16px',
    ]);
  });

  it('skips a group with no settings', () => {
    expect(
      scaleProblems({ scale: { space: { '100': { $value: 1 } } } })
    ).toEqual([]);
  });

  // NFR-05
  it.each([
    [
      'ratio',
      1,
      {
        above: 1,
        base: 16,
        below: 0,
        mode: 'ratio',
        round: 1,
        unit: 'px',
      },
    ],
    [
      'ratio',
      0.8,
      {
        above: 1,
        base: 16,
        below: 0,
        mode: 'ratio',
        round: 1,
        unit: 'px',
      },
    ],
    [
      'hybrid',
      0.8,
      {
        above: 1,
        grid: 4,
        limit: 8,
        mode: 'hybrid',
        unit: 'px',
      },
    ],
  ])('names the scale of a %s ratio of %s', (_mode, ratio, settings) => {
    expect(scaleProblems(built({ ...settings, ratio }))).toContain(
      `scale.space: the ratio ${ratio} is 1 or less`
    );
  });

  it('names the scale of a derived ratio of 0.8', () => {
    const tree = withSteps({
      scale: {
        line: {
          $extensions: {
            kinscape: {
              from: 'text',
              mode: 'derived',
              ratio: 0.8,
              round: 4,
              unit: 'px',
            },
          },
        },
        text: {
          $extensions: {
            kinscape: {
              above: 1,
              base: 16,
              below: 1,
              mode: 'ratio',
              ratio: 1.25,
              round: 1,
              unit: 'px',
            },
          },
        },
      },
    });

    expect(scaleProblems(tree)).toContain(
      'scale.line: the ratio 0.8 is 1 or less'
    );
  });
});
