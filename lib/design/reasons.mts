/** The one list of reasons for a size that stays off the scales. Local values, `data-own` marks and typed tokens read it. */

import type { Reason } from '#ks/lib/design/types.ts';

const SHAPES = [
  /^((min|max)-)?(width|height|block-size|inline-size)$/,
  /^border(-[a-z]+)*-radius$/,
  /^border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-width)?$/,
  /^grid-template-(columns|rows)$/,
];
const isShape = (property: string) =>
  SHAPES.some(shape => shape.test(property));
const DRAWING = /^(stroke-width|letter-spacing|font-size|--point-[xy])$/;
const FRAME = /^(width|height|min-height)$/;

export const REASONS: Reason[] = [
  {
    em: true,
    form: 'grid',
    label: 'A shape:',
    name: 'shape',
    places: ['board', 'local', 'token'],
    reads: property => isShape(property),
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
    reads: property => isShape(property) || DRAWING.test(property),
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

/** Each length of `value` as sign, digits and unit. The unit can be any word, as in `sizes.mts`. */
const LENGTH = /(?<![\w.#])(?<!\w-)-?(\d*\.\d+|\d+)[a-z]+(?![\w%.])/g;

/** A unit that is no length: a resolution, an angle, a share of a track or a duration. */
const NO_LENGTH = /^-?[\d.]+(x|dppx|dpi|dpcm|deg|grad|rad|turn|fr|m?s)$/;

/** True if the size `text` is on the form of `reason`. Only `px`, `rem` and `em` can be; `any` takes every size. */
const onForm = (reason: Reason, text: string): boolean => {
  if (reason.form === 'any') return true;

  const parsed = /^-?(\d*\.\d+|\d+)([a-z]*)$/.exec(text);

  if (parsed === null) return false;

  const [, digits, unit] = parsed;
  const number = Number(digits);

  if (number === 0) return true;

  if (unit === 'em') return reason.em;

  if (unit !== 'px') return false;

  return reason.form === 'one' ? number === 1 : number % 4 === 0;
};

/** The lengths of `value` in any unit: a bare number is one if it is the whole value. */
export const lengthsOf = (value: string): string[] => {
  const bare = /^\s*-?(\d*\.\d+|\d+)\s*$/.exec(value);

  return bare === null
    ? [...value.matchAll(LENGTH)]
        .map(match => match[0])
        .filter(text => !NO_LENGTH.test(text))
    : [value.trim()];
};

/** The lengths of `value` that are off the form of `reason`. */
export const offForm = (reason: Reason, value: string): string[] =>
  lengthsOf(value).filter(text => !onForm(reason, text));

/** True if the length `value` is `1em`, the box of the text itself. Another em length passes only in the properties of its reason. */
export const isOneEm = (value: string): boolean => /^1(\.0+)?em$/.test(value);

/** True if the reason called `name` is on the list of `place`. */
export const isListedFor = (
  name: string,
  place: 'board' | 'local' | 'token'
): boolean => reasonFor(name)?.places.includes(place) ?? false;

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
    (reason.reads(property) || (reason.em && isOneEm(value)))
  );
};

/** What the form of `reason` is, for a message. */
export const formText = (reason: Reason): string => {
  if (reason.form === 'one') return '1px';
  if (reason.form !== 'grid') return 'any value';

  return reason.em ? 'px on the 4px grid or em' : 'px on the 4px grid';
};
