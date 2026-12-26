import { screen, within } from '@testing-library/react';
import { onTestFinished, vi } from 'vitest';

import { stubPhone } from '@ks/__tests__/dom-stand-ins';

// A page test imports this file before the page, so that these mocks stand when the page loads.
vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

/** Makes each media query match, as on a phone. The test puts the desktop back when it ends. */
export const phoneScreen = () => {
  onTestFinished(stubPhone());
};

/** The point details that a phone shows in the Map date sheet. */
export const dateSheetDetails = () =>
  within(screen.getByRole('region', { name: 'Map date' })).getByRole('group', {
    name: 'Point details',
  });
