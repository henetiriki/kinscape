import { describe, expect, it } from 'vitest';

import type { DtcgTree } from '@ks/lib/design/types.ts';

import {
  shadowProblems,
  typeStepProblems,
  uppercaseRoles,
} from '@ks/lib/design/step-rules.mts';

const px = (value: number) => ({ unit: 'px', value });
const layer = (y: number, blur: number, spread = 0, x = 0) => ({
  blur: px(blur),
  offsetX: px(x),
  offsetY: px(y),
  spread: px(spread),
});

/** `scale.shadow` as in the token file: steps 1, 2, 3, 4, 6, 8, 11, 16, 23, 32, 45 and a blur of 3. */
const shadowScale = (kinscape: Record<string, unknown> = {}) => ({
  shadow: {
    $extensions: {
      kinscape: {
        above: 7,
        base: 4,
        below: 3,
        blur: 3,
        mode: 'ratio',
        ratio: 1.414,
        round: 1,
        unit: 'px',
        ...kinscape,
      },
    },
  },
});

const shadows = (shadow: Record<string, unknown>, kinscape = {}): DtcgTree => ({
  scale: shadowScale(kinscape),
  shadow,
});

const token = (value: unknown) => ({ $type: 'shadow', $value: value });

// NFR-06
describe('shadowProblems', () => {
  it('passes a layer of each kind of the rule', () => {
    expect(
      shadowProblems(
        shadows({
          modal: token(layer(16, 45)),
          raised: token([layer(1, 4), layer(6, 16)]),
          sheet: token(layer(-8, 23)),
          thumb: token([layer(0, 0, 1), layer(2, 6)]),
        })
      )
    ).toEqual([]);
  });

  it('names the token, the layer and the blur of a layer off the rule', () => {
    expect(
      shadowProblems(shadows({ raised: token([layer(1, 4), layer(6, 20)]) }))
    ).toEqual([
      'shadow.raised layer 2: blur 20px is not 3 steps above 6px (16px)',
    ]);
  });

  it('names a blur that has no step above the offset', () => {
    expect(shadowProblems(shadows({ big: token(layer(45, 45)) }))).toEqual([
      'shadow.big layer 1: blur 45px is not 3 steps above 45px (no step)',
    ]);
  });

  it('fails an offset that is not a step, and skips the blur', () => {
    expect(shadowProblems(shadows({ a: token(layer(5, 16)) }))).toEqual([
      'shadow.a layer 1: offsetY 5px is not a step',
    ]);
    expect(
      shadowProblems(shadows({ a: token({ ...layer(1, 4), offsetY: '{x}' }) }))
    ).toEqual(['shadow.a layer 1: offsetY "{x}" is not a step']);
  });

  it('fails an offsetX that is not 0', () => {
    expect(shadowProblems(shadows({ a: token(layer(1, 4, 0, 2)) }))).toEqual([
      'shadow.a layer 1: offsetX 2px is not 0px',
    ]);
  });

  it('fails a spread on a layer that is not a ring', () => {
    expect(shadowProblems(shadows({ a: token(layer(1, 4, 1)) }))).toEqual([
      'shadow.a layer 1: spread 1px is not 0px',
    ]);
  });

  it('fails a ring whose spread is not a step', () => {
    expect(shadowProblems(shadows({ a: token(layer(0, 0, 5)) }))).toEqual([
      'shadow.a layer 1: ring spread 5px is not a step',
    ]);
  });

  it('reports each problem of a ring and skips a group note', () => {
    expect(
      shadowProblems(
        shadows({ $description: 'x', a: token(layer(0, 0, 1, 3)) })
      )
    ).toEqual(['shadow.a layer 1: offsetX 3px is not 0px']);
  });

  it('reads the blur from the settings', () => {
    expect(
      shadowProblems(shadows({ a: token(layer(1, 3)) }, { blur: 2 }))
    ).toEqual([]);
  });

  it('fails a tree with no ratio settings', () => {
    expect(shadowProblems({ shadow: {} })).toEqual([
      'scale.shadow: has no ratio settings',
    ]);
    expect(
      shadowProblems({
        scale: {
          shadow: {
            $extensions: { kinscape: { grid: 1, mode: 'grid', steps: 1 } },
          },
        },
      })
    ).toEqual(['scale.shadow: has no ratio settings']);
  });

  it('treats a missing blur setting as 0 steps', () => {
    const tree = shadows({ a: token(layer(1, 1)) });
    const settings = (
      (tree.scale as DtcgTree).shadow as {
        $extensions: { kinscape: Record<string, unknown> };
      }
    ).$extensions.kinscape;

    delete settings.blur;

    expect(shadowProblems(tree)).toEqual([]);
  });
});

/** One type role. `weight` and `tracking` are the `$value` of the token. */
const role = (
  font: string,
  size: string,
  weight: unknown,
  tracking: unknown
) => ({
  font: { $value: font },
  size: { $value: size },
  tracking: { $value: tracking },
  weight: { $value: weight },
});

const typed = (type: Record<string, unknown>): DtcgTree => ({
  scale: { weight: { $extensions: {}, '400': {}, '700': {} } },
  type,
});

const none = '{scale.tracking.none}';
const tight = '{scale.tracking.tight}';
const wide = '{scale.tracking.wide}';

// NFR-06
describe('typeStepProblems', () => {
  it('passes a role on each rule', () => {
    expect(
      typeStepProblems(
        typed({
          $description: 'x',
          body: role(
            '{font.body}',
            '{scale.text.400}',
            '{scale.weight.400}',
            none
          ),
          h1: role(
            '{font.display}',
            '{scale.text.800}',
            '{scale.weight.700}',
            tight
          ),
          overline: role(
            '{font.body}',
            '{scale.text.200}',
            '{scale.weight.700}',
            wide
          ),
        }),
        ['overline']
      )
    ).toEqual([]);
  });

  it('names the role of a typed weight', () => {
    expect(
      typeStepProblems(
        typed({ h1: role('{font.body}', '{scale.text.400}', 500, none) }),
        []
      )
    ).toEqual(['type.h1 weight: 500 is not a scale.weight step']);
  });

  it('names the role of a weight that refers to no step', () => {
    expect(
      typeStepProblems(
        typed({
          a: role(
            '{font.body}',
            '{scale.text.400}',
            '{scale.weight.550}',
            none
          ),
        }),
        []
      )
    ).toEqual(['type.a weight: {scale.weight.550} is not a scale.weight step']);
  });

  it('names a role with no weight token', () => {
    expect(
      typeStepProblems(
        typed({
          a: {
            font: { $value: '{font.body}' },
            size: { $value: '{scale.text.400}' },
            tracking: { $value: none },
          },
        }),
        []
      )
    ).toEqual(['type.a weight: undefined is not a scale.weight step']);
  });

  it('names the role of a tracking that breaks the rule', () => {
    expect(
      typeStepProblems(
        typed({
          h1: role(
            '{font.display}',
            '{scale.text.800}',
            '{scale.weight.700}',
            none
          ),
          mono: role(
            '{font.mono}',
            '{scale.text.800}',
            '{scale.weight.400}',
            tight
          ),
          overline: role(
            '{font.body}',
            '{scale.text.200}',
            '{scale.weight.400}',
            -0.015
          ),
        }),
        ['overline']
      )
    ).toEqual([
      'type.h1 tracking: {scale.tracking.none} breaks the tracking rule, it takes {scale.tracking.tight}',
      'type.mono tracking: {scale.tracking.tight} breaks the tracking rule, it takes {scale.tracking.none}',
      'type.overline tracking: -0.015 breaks the tracking rule, it takes {scale.tracking.wide}',
    ]);
  });

  it('keeps a Bricolage role under text 800 at none', () => {
    expect(
      typeStepProblems(
        typed({
          h2: role(
            '{font.display}',
            '{scale.text.600}',
            '{scale.weight.700}',
            none
          ),
        }),
        []
      )
    ).toEqual([]);
  });

  it('names a role with no tracking token', () => {
    expect(
      typeStepProblems(
        typed({
          a: {
            font: { $value: '{font.body}' },
            size: { $value: '{scale.text.400}' },
            weight: { $value: '{scale.weight.400}' },
          },
        }),
        []
      )
    ).toEqual([
      'type.a tracking: undefined breaks the tracking rule, it takes {scale.tracking.none}',
    ]);
  });

  it('reads a tree with no type or weight group', () => {
    expect(typeStepProblems({}, [])).toEqual([]);
    expect(
      typeStepProblems(
        {
          type: {
            a: role(
              '{font.body}',
              '{scale.text.400}',
              '{scale.weight.400}',
              none
            ),
          },
        },
        []
      )
    ).toEqual(['type.a weight: {scale.weight.400} is not a scale.weight step']);
  });

  it('reads a role with no size token', () => {
    expect(
      typeStepProblems(
        typed({
          a: {
            font: { $value: '{font.display}' },
            tracking: { $value: none },
            weight: { $value: '{scale.weight.400}' },
          },
        }),
        []
      )
    ).toEqual([]);
  });

  it('reads a role with a size that is not a text step', () => {
    expect(
      typeStepProblems(
        typed({
          a: role('{font.display}', '16px', '{scale.weight.400}', none),
        }),
        []
      )
    ).toEqual([]);
  });
});

// NFR-06
describe('uppercaseRoles', () => {
  it('lists the roles whose class sets uppercase, as role names', () => {
    expect(
      uppercaseRoles(
        '.body { color: red; }\n.monoTitle {\n  text-transform: uppercase;\n}\n/* .x { text-transform: uppercase; } */\n.none { text-transform: none; }'
      )
    ).toEqual(['mono-title']);
  });

  it('reads each selector of a shared rule, a compound selector and a rule in a media query', () => {
    expect(
      uppercaseRoles(
        '.overline, .monoCaption { text-transform: uppercase; }\n.label[data-x] { text-transform: uppercase; }\n@media (width < 600px) { .eyebrow { text-transform: uppercase; } }\n:global(html) { text-transform: uppercase; }'
      )
    ).toEqual(['overline', 'mono-caption', 'label', 'eyebrow']);
  });
});
