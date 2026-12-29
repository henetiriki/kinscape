import { expect, it } from 'vitest';

import { indexBy } from '@ks/lib/domain/collections/index-by.mts';

it('lists each item under each of its keys, in the order of the items', () => {
  const index = indexBy(['ab', 'b', ''], text => text);

  expect([...index]).toEqual([
    ['a', ['ab']],
    ['b', ['ab', 'b']],
  ]);
});
