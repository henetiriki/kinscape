import { describe, expect, it } from 'vitest';

import {
  formText,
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
    ['nudge', 'margin', '1px'],
    ['nudge', 'top', '-1px'],
    ['drawing', 'width', '3px'],
    ['drawing', 'stroke-width', '3.5px'],
    ['drawing', 'letter-spacing', '0.5px'],
    ['drawing', 'font', '14px'],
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
    ['shape', 'font-size', '8px'],
    ['nudge', 'margin', '2px'],
    ['nudge', 'margin', '1em'],
    ['drawing', 'margin', '3px'],
    ['drawing', 'left', '545px'],
    ['drawing', 'z-index', '2'],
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

describe('formText', () => {
  it('names the form of each reason', () => {
    expect(formText(reasonFor('shape')!)).toBe('px on the 4px grid or em');
    expect(formText(reasonFor('frame')!)).toBe('px on the 4px grid');
    expect(formText(reasonFor('nudge')!)).toBe('1px');
    expect(formText(reasonFor('drawing')!)).toBe('any value');
  });
});
