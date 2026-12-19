import { describe, expect, it } from 'vitest';

import { inferredHint } from '@ks/features/people/components/pin-messages.ts';

// PIN-10. Data is synthetic.
describe('inferredHint', () => {
  it('names the Place, the event type and the date of the giving Pin', () => {
    expect(
      inferredHint({
        date1: '1850',
        eventType: 'birth',
        placeName: 'Graaff-Reinet',
        qualifier: 'ABT',
      })
    ).toBe('Shown at Graaff-Reinet from your Birth of about 1850');
  });

  it('drops "In" of an exact year', () => {
    expect(
      inferredHint({
        date1: '1850',
        eventType: 'birth',
        placeName: 'Graaff-Reinet',
        qualifier: 'EXACT',
      })
    ).toBe('Shown at Graaff-Reinet from your Birth of 1850');
  });

  it('drops "On" of an exact day', () => {
    expect(
      inferredHint({
        date1: '1850-03-14',
        eventType: 'baptism',
        placeName: 'Cradock',
        qualifier: 'EXACT',
      })
    ).toBe('Shown at Cradock from your Baptism of 14 March 1850');
  });

  it('keeps the capital letter of an exact month', () => {
    expect(
      inferredHint({
        date1: '1850-03',
        eventType: 'baptism',
        placeName: 'Cradock',
        qualifier: 'EXACT',
      })
    ).toBe('Shown at Cradock from your Baptism of March 1850');
  });

  it('lower-cases the first letter of a range', () => {
    expect(
      inferredHint({
        date1: '1850',
        date2: '1855',
        eventType: 'residence',
        placeName: 'Cradock',
        qualifier: 'BET',
      })
    ).toBe('Shown at Cradock from your Residence of between 1850 and 1855');
  });

  it('reads "the place of" when the Place has no name on the day', () => {
    expect(
      inferredHint({
        date1: '1850',
        eventType: 'birth',
        qualifier: 'ABT',
      })
    ).toBe('Shown at the place of your Birth of about 1850');
  });
});
