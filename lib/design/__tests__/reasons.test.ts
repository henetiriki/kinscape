import { describe, expect, it } from 'vitest';

import {
  formText,
  isListedFor,
  listedReasons,
  offForm,
  passes,
  reasonFor,
  REASONS,
  typedLabels,
} from '@ks/lib/design/reasons.mts';

// NFR-05, NFR-06
describe('the reasons', () => {
  it('lists shape, nudge, drawing, frame and floor', () => {
    expect(REASONS.map(({ name }) => name)).toEqual([
      'shape',
      'nudge',
      'drawing',
      'frame',
      'floor',
    ]);
  });

  it('finds a reason by name, and not an unlisted one', () => {
    expect(reasonFor('frame')?.name).toBe('frame');
    expect(reasonFor('misc')).toBeUndefined();
  });

  it('joins the reasons of each place for a message', () => {
    expect(listedReasons('local')).toBe('shape, nudge or drawing');
    expect(listedReasons('board')).toBe('shape, nudge, drawing or frame');
    expect(listedReasons('token')).toBe('shape, nudge, drawing or floor');
  });

  it('gives each typed label, and none to frame', () => {
    expect(typedLabels()).toEqual([
      'A shape:',
      'A nudge:',
      'A drawing:',
      'A floor:',
    ]);
  });
});

describe('passes', () => {
  it.each([
    ['shape', 'width', '28px'],
    ['shape', 'min-height', '4px'],
    ['shape', 'border-top-left-radius', '8px'],
    ['shape', 'border-width', '4px'],
    ['shape', 'grid-template-columns', '40px'],
    ['shape', 'margin', '1em'],
    ['shape', 'padding-block', '1em'],
    ['shape', 'width', '0.5em'],
    ['nudge', 'margin', '1px'],
    ['nudge', 'top', '-1px'],
    ['drawing', 'width', '3px'],
    ['drawing', 'stroke-width', '3.5px'],
    ['drawing', 'letter-spacing', '0.5px'],
    ['drawing', 'font-size', '14px'],
    ['drawing', '--point-x', '545px'],
    ['drawing', 'width', '80vh'],
    ['frame', 'min-height', '1640px'],
    ['frame', 'height', '900px'],
  ])('passes %s in %s at %s', (reason, property, value) => {
    expect(passes(reason, property, value)).toBe(true);
  });

  it.each([
    ['shape', 'width', '26px'],
    ['shape', 'width', '2rem'],
    ['shape', 'margin', '8px'],
    ['shape', 'padding', '0.5em'],
    ['drawing', 'margin', '2em'],
    ['shape', 'font-size', '8px'],
    ['nudge', 'margin', '2px'],
    ['nudge', 'margin', '1em'],
    ['drawing', 'margin', '3px'],
    ['drawing', 'left', '545px'],
    ['drawing', 'z-index', '2'],
    ['drawing', 'font', '14px'],
    ['drawing', 'line-height', '22px'],
    ['shape', 'width', 'auto'],
    ['shape', 'width', '80vh'],
    ['shape', 'height', '60ch'],
    ['nudge', 'margin', '2'],
    ['frame', 'padding', '72px'],
    ['frame', 'width', '1em'],
    ['frame', 'width', '26px'],
    ['floor', 'width', '44px'],
    ['misc', 'width', '8px'],
  ])('fails %s in %s at %s', (reason, property, value) => {
    expect(passes(reason, property, value)).toBe(false);
  });
});

describe('offForm', () => {
  it('lists each length off the form of the reason', () => {
    const shape = reasonFor('shape')!;

    expect(offForm(shape, 'calc(var(--a) + 5px) 8px 3rem 1em 0px')).toEqual([
      '5px',
      '3rem',
    ]);
    expect(offForm(reasonFor('drawing')!, '3.5px')).toEqual([]);
  });
});

describe('offForm in a unit that is not px, rem or em', () => {
  it('fails each unit but px and em, and a bare number that is the whole value', () => {
    const shape = reasonFor('shape')!;

    expect(offForm(shape, '60ch 2vh 8px 1em')).toEqual(['60ch', '2vh']);
    expect(offForm(shape, '3')).toEqual(['3']);
    expect(offForm(shape, '0')).toEqual([]);
    expect(offForm(reasonFor('nudge')!, '2vh')).toEqual(['2vh']);
  });

  it('passes an angle, a duration, a track share and a number inside a function', () => {
    const shape = reasonFor('shape')!;

    expect(
      offForm(shape, 'rotate(45deg) 3s 2fr rgba(139, 74, 28, 0.34) 8px')
    ).toEqual([]);
  });

  it('passes every size under drawing', () => {
    expect(offForm(reasonFor('drawing')!, '60ch 3')).toEqual([]);
  });
});

describe('isListedFor', () => {
  it('says whether a reason serves a place', () => {
    expect(isListedFor('shape', 'local')).toBe(true);
    expect(isListedFor('frame', 'local')).toBe(false);
    expect(isListedFor('frame', 'board')).toBe(true);
    expect(isListedFor('misc', 'board')).toBe(false);
  });
});

describe('formText', () => {
  it('names the form of each reason', () => {
    expect(formText(reasonFor('shape')!)).toBe('px on the 4px grid or em');
    expect(formText(reasonFor('frame')!)).toBe('px on the 4px grid');
    expect(formText(reasonFor('nudge')!)).toBe('1px');
    expect(formText(reasonFor('drawing')!)).toBe('any value');
  });
});
