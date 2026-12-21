import { afterEach, beforeEach } from 'vitest';

import { stubPhone } from '@ks/__tests__/dom-stand-ins';

/** Makes each test of the enclosing `describe` run on a phone: every media query matches. */
export const phoneViewport = () => {
  let desktop: () => void;

  beforeEach(() => {
    desktop = stubPhone();
  });

  afterEach(() => {
    desktop();
  });
};
