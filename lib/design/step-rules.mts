/** The rules that tie a shadow, a type weight and a type tracking to a `scale` group (SC.17.2). */

import type {
  DtcgDimension,
  DtcgShadowLayer,
  DtcgTree,
  ScaleSettings,
} from '#ks/lib/design/types.ts';

import { uncommented } from '#ks/lib/design/groups.mts';
import { stepsOf } from '#ks/lib/design/scales.mts';

/** The lengths of a shadow layer, with the keys of `DtcgShadowLayer`. */
type Layer = Partial<
  Record<Exclude<keyof DtcgShadowLayer, 'color' | 'inset'>, Length>
>;

/** A layer length: a dimension, a `{reference}` or a missing length. */
type Length = DtcgDimension | string | undefined;

const LENGTH_KEYS: (keyof Layer)[] = ['offsetX', 'offsetY', 'blur', 'spread'];

/** The layers of a shadow token: one layer or a list. */
const layersOf = (value: unknown): Layer[] =>
  (Array.isArray(value) ? value : [value]) as Layer[];

/** The px of a layer length, or `undefined` for a reference, another unit or a missing length. */
const pxOf = (length: Length): number | undefined =>
  typeof length === 'object' && length.unit === 'px' ? length.value : undefined;

const show = (length: Length): string => {
  const px = pxOf(length);

  return px === undefined ? JSON.stringify(length) : `${px}px`;
};

const groupOf = (tree: DtcgTree, name: string): DtcgTree =>
  (tree[name] ?? {}) as DtcgTree satisfies DtcgTree;

/** The problems of one shadow layer, as the shadow rule of `tokens.md` › Scales says. `where` names the token and the layer. */
const layerProblems = (
  where: string,
  layer: Layer,
  steps: number[],
  blur: number
): string[] => {
  const [x, y, b, spread] = LENGTH_KEYS.map(key => pxOf(layer[key]));
  const problems: string[] = [];
  const isStep = (px: number | undefined) =>
    px !== undefined && steps.includes(px);

  if (x !== 0) {
    problems.push(`${where}: offsetX ${show(layer.offsetX)} is not 0px`);
  }

  // A ring has no offset and no blur, and its spread is a step.
  if (y === 0 && b === 0) {
    return isStep(spread)
      ? problems
      : [
          ...problems,
          `${where}: ring spread ${show(layer.spread)} is not a step`,
        ];
  }

  if (spread !== 0) {
    problems.push(`${where}: spread ${show(layer.spread)} is not 0px`);
  }

  const offset = y === undefined ? undefined : Math.abs(y);

  if (!isStep(offset)) {
    return [
      ...problems,
      `${where}: offsetY ${show(layer.offsetY)} is not a step`,
    ];
  }

  const wanted = steps[steps.indexOf(offset!) + blur];

  if (b !== wanted) {
    const step = wanted === undefined ? 'no step' : `${wanted}px`;

    problems.push(
      `${where}: blur ${show(layer.blur)} is not ${blur} steps above ${offset}px (${step})`
    );
  }

  return problems;
};

/**
 * Each shadow layer that breaks the shadow rule. The steps and the `blur` come from the settings of
 * `scale.shadow`. Each message names the token and the layer.
 */
export const shadowProblems = (tree: DtcgTree): string[] => {
  const settings = (groupOf(tree, 'scale').shadow as DtcgTree | undefined)
    ?.$extensions as { kinscape?: ScaleSettings } | undefined;

  if (settings?.kinscape?.mode !== 'ratio') {
    return ['scale.shadow: has no ratio settings'];
  }

  const { blur = 0 } = settings.kinscape;
  const steps = stepsOf('shadow', settings.kinscape, tree).map(
    step => step.value
  );

  return Object.entries(groupOf(tree, 'shadow')).flatMap(([name, token]) =>
    name.startsWith('$')
      ? []
      : layersOf((token as DtcgTree).$value).flatMap((layer, at) =>
          layerProblems(`shadow.${name} layer ${at + 1}`, layer, steps, blur)
        )
  );
};

const refOf = (token: unknown): string | undefined => {
  const value = (token as DtcgTree | undefined)?.$value;

  return typeof value === 'string' ? value : undefined;
};

/** The tracking step that a role takes: `tight` for a large Bricolage role, `wide` for an uppercase role, else `none`. */
const trackingStep = (
  role: string,
  type: DtcgTree,
  uppercase: string[]
): string => {
  const size = /^\{scale\.text\.(\d+)\}$/.exec(refOf(type.size) ?? '');

  if (refOf(type.font) === '{font.display}' && Number(size?.[1]) >= 800) {
    return 'tight';
  }

  return uppercase.includes(role) ? 'wide' : 'none';
};

/**
 * Each type role whose weight does not refer to a `scale.weight` step, and each whose tracking is not
 * the step of the tracking rule. `uppercase` lists the roles whose class sets `text-transform: uppercase`.
 */
export const typeStepProblems = (
  tree: DtcgTree,
  uppercase: string[]
): string[] =>
  Object.entries(groupOf(tree, 'type')).flatMap(([role, type]) => {
    if (role.startsWith('$')) return [];

    const weight = refOf((type as DtcgTree).weight);
    const tracking = refOf((type as DtcgTree).tracking);
    const step = `{scale.tracking.${trackingStep(role, type as DtcgTree, uppercase)}}`;
    const weightSteps = Object.keys(
      groupOf(groupOf(tree, 'scale'), 'weight')
    ).filter(key => !key.startsWith('$'));
    const named = /^\{scale\.weight\.(\d+)\}$/.exec(weight ?? '')?.[1];

    return [
      ...(named !== undefined && weightSteps.includes(named)
        ? []
        : [
            `type.${role} weight: ${weight ?? JSON.stringify(((type as DtcgTree).weight as DtcgTree | undefined)?.$value)} is not a scale.weight step`,
          ]),
      ...(tracking === step
        ? []
        : [
            `type.${role} tracking: ${tracking ?? JSON.stringify(((type as DtcgTree).tracking as DtcgTree | undefined)?.$value)} breaks the tracking rule, it takes ${step}`,
          ]),
    ];
  });

/**
 * The type roles whose class in a CSS module sets `text-transform: uppercase`. `monoTitle` is the role `mono-title`.
 * A rule can list more than one selector, and a selector can add to its class (`.overline[data-x]`): each selector gives its first class.
 */
export const uppercaseRoles = (css: string): string[] =>
  [
    ...uncommented(css).matchAll(
      /(?<![^{}])(?<selectors>[^{}]+)\{(?<body>[^{}]*)\}/g
    ),
  ]
    .filter(({ groups }) => /text-transform\s*:\s*uppercase/.test(groups!.body))
    .flatMap(({ groups }) =>
      groups!.selectors
        .split(',')
        .flatMap(selector => /\.([A-Za-z]\w*)/.exec(selector)?.[1] ?? [])
    )
    .map(name =>
      name.replaceAll(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
    );
