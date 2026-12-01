/** The one list of reasons for a size that stays off the scales. Local values, `data-own` marks and typed tokens read it. */

import type { Reason } from '#ks/lib/design/types.ts';

const SHAPE =
  /^(((min|max)-)?(width|height|block-size|inline-size)|border(-[a-z]+)*-radius|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-width)?|grid-template-(columns|rows))$/;
const DRAWING = /^(stroke-width|letter-spacing|font-size|font|--point-[xy])$/;
const FRAME = /^(width|height|min-height)$/;

export const REASONS: Reason[] = [
  {
    em: true,
    form: 'grid',
    label: 'A shape:',
    name: 'shape',
    places: ['board', 'local', 'token'],
    reads: property => SHAPE.test(property),
  },
  {
    em: false,
    form: 'one',
    label: 'A nudge:',
    name: 'nudge',
    places: ['board', 'local', 'token'],
    reads: () => true,
  },
  {
    em: true,
    form: 'any',
    label: 'A drawing:',
    name: 'drawing',
    places: ['board', 'local', 'token'],
    reads: property => SHAPE.test(property) || DRAWING.test(property),
  },
  {
    em: false,
    form: 'grid',
    name: 'frame',
    places: ['board'],
    reads: property => FRAME.test(property),
  },
  {
    em: false,
    form: 'any',
    label: 'A floor:',
    name: 'floor',
    places: ['token'],
    reads: () => false,
  },
];

/** The reason called `name`, or undefined if it is not on the list. */
export const reasonFor = (name: string): Reason | undefined =>
  REASONS.find(reason => reason.name === name);

/** The reasons of `place` as a message lists them: `shape, nudge or drawing`. */
export const listedReasons = (place: 'board' | 'local' | 'token'): string => {
  const names = REASONS.filter(reason => reason.places.includes(place)).map(
    reason => reason.name
  );

  return `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
};

/** The labels of the typed tokens. */
export const typedLabels = (): string[] =>
  REASONS.flatMap(reason => (reason.label === undefined ? [] : [reason.label]));

/** Each length of `value` as sign, digits and unit. Only `px`, `rem` and `em` count. */
const LENGTH = /(?<![\w.#])-?(\d*\.\d+|\d+)(px|rem|em)(?![\w%.])/g;

/** True if the size `text` is on the form of `reason`. A size in another unit, or with none, is on no form but `any`. */
const onForm = (reason: Reason, text: string): boolean => {
  if (reason.form === 'any') return true;

  const [, digits, unit] = /^-?(\d*\.\d+|\d+)(px|rem|em)$/.exec(text) ?? [];

  if (unit === undefined) return false;

  const number = Number(digits);

  if (number === 0) return true;

  if (unit === 'em') return reason.em;

  if (reason.form === 'one') return unit === 'px' && number === 1;

  return unit === 'px' && number % 4 === 0;
};

/** The lengths of `value` that are off the form of `reason`. */
export const offForm = (reason: Reason, value: string): string[] =>
  [...value.matchAll(LENGTH)]
    .map(match => match[0])
    .filter(text => !onForm(reason, text));

/** True if the length `value` in `property` passes under the reason named `name`. */
export const passes = (
  name: string,
  property: string,
  value: string
): boolean => {
  const reason = reasonFor(name);

  return (
    reason !== undefined &&
    onForm(reason, value) &&
    (reason.reads(property) || (reason.em && /^-?[\d.]+em$/.test(value)))
  );
};

/** What the form of `reason` is, for a message. */
export const formText = (reason: Reason): string =>
  reason.form === 'one'
    ? '1px'
    : reason.form === 'grid'
      ? `px on the 4px grid${reason.em ? ' or em' : ''}`
      : 'any value';
