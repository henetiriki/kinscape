import type { Metadata } from 'next';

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

/** The titles that these page modules give their browser tabs. */
export const titlesOf = (...pages: Metadata[]) =>
  pages.map(({ title }) => title);

/** The date that the date field of the map shows. */
export const dateShown = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Date shown' }).value;

/** The point on the map at which a popup stands. */
export const popupPoint = (popup: HTMLElement) => {
  const style = popup.parentElement?.style;

  return {
    x: style?.getPropertyValue('--x'),
    y: style?.getPropertyValue('--y'),
  };
};

/** The radio of the Event window that has this number of years. */
export const eventWindowRadio = (years: string) =>
  within(
    screen.getByRole('radiogroup', { name: 'Event window' })
  ).getByRole<HTMLInputElement>('radio', { name: years });

/** The point details that a phone shows in the Map date sheet. */
export const dateSheetDetails = () =>
  within(screen.getByRole('region', { name: 'Map date' })).getByRole('group', {
    name: 'Point details',
  });
