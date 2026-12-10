import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';

/** A synthetic Person summary: each text is empty, and `fields` fills the ones that a test reads. */
export const person = (fields: Partial<PersonSummary>): PersonSummary => ({
  born: '',
  bornReading: '',
  deceased: false,
  died: '',
  diedReading: '',
  givenNames: '',
  id: 'p',
  maidenName: '',
  surname: '',
  variants: [],
  ...fields,
});
