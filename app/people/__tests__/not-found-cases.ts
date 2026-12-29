import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { jar } from '@ks/app/people/__tests__/people-page-setup';

/**
 * The cases in which a page of one Person shows the not-found state. `others` is the id of a Person of
 * the second Account, and `leak` matches the name of that Person.
 */
export const notFoundCases = ({
  leak,
  mine,
  open,
  others,
  setup,
}: {
  leak: RegExp;
  mine: string;
  open: (id: string) => Promise<unknown>;
  others: string;
  setup: () => Promise<unknown>;
}) => {
  it.each([
    ['no Person', '01900000-0000-7000-8000-0000000000c1'],
    ["a Person in another Account's Tree", others],
    ['an id that is no UUID', 'nope'],
  ])('shows the not-found state for %s', async (_what, id) => {
    await setup();
    await open(id);

    screen.getByText('Person not found');
    expect(screen.queryByText(leak)).toBeNull();
  });

  it('shows the not-found state when the cookie opens no Tree', async () => {
    await setup();
    jar.get.mockReturnValue({ value: 'x'.repeat(43) });
    await open(mine);

    expect(screen.getByText('Person not found')).toBeVisible();
  });
};
