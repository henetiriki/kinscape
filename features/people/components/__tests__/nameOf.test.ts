import { describe, expect, it } from 'vitest';

import { nameOf } from '@ks/features/people/components/nameOf';
import { person } from '@ks/lib/domain/persons/__tests__/person';

// EXP-04
describe('nameOf', () => {
  it('joins the given names and the surname with one space', () => {
    expect(nameOf(person({ givenNames: 'Maria', surname: 'Rossouw' }))).toBe(
      'Maria Rossouw'
    );
  });

  it('has no space at the start when the given names are empty', () => {
    expect(nameOf(person({ surname: 'Rossouw' }))).toBe('Rossouw');
  });

  it('has no space at the end when the surname is empty', () => {
    expect(nameOf(person({ givenNames: 'Maria' }))).toBe('Maria');
  });
});
