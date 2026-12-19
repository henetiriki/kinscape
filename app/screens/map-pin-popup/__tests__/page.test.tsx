import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import FailedPage, {
  metadata as failed,
} from '@ks/app/screens/map-pin-popup/failed/page';
import InferredPage, {
  metadata as inferred,
} from '@ks/app/screens/map-pin-popup/inferred/page';
import LoadingPage, {
  metadata as loading,
} from '@ks/app/screens/map-pin-popup/loading/page';
import Page, { metadata } from '@ks/app/screens/map-pin-popup/page';
import Place1790Page, {
  metadata as place1790,
} from '@ks/app/screens/map-pin-popup/place/1790/page';
import Place2022Page, {
  metadata as place2022,
} from '@ks/app/screens/map-pin-popup/place/2022/page';
import PlacePage, {
  metadata as place,
} from '@ks/app/screens/map-pin-popup/place/page';
import PlaceUnnamedPage, {
  metadata as placeUnnamed,
} from '@ks/app/screens/map-pin-popup/place/unnamed/page';
import RangePage, {
  metadata as range,
} from '@ks/app/screens/map-pin-popup/range/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

const desktop = window.matchMedia;

afterEach(() => {
  window.matchMedia = desktop;
});

const show = async (page: typeof Page) => render(await page());

const dateShown = () =>
  (screen.getByRole('textbox', { name: 'Date shown' }) as HTMLInputElement)
    .value;

// PIN-02, PIN-05. Data is synthetic.
it('shows the loaded popup with its row at Example Farm, on 1950-01-01, with the panel of the boards, on a desktop', async () => {
  await show(Page);

  const popup = screen.getByRole('dialog', { name: 'Pin details' });

  expect(popup.parentElement?.style.getPropertyValue('--x')).toBe('940px');
  expect(popup.parentElement?.style.getPropertyValue('--y')).toBe('400px');
  within(popup).getByRole('heading', { name: 'Example Person' });
  expect(
    within(popup).getByText('Example Street, Bloemfontein').textContent
  ).toBe('Example Street, Bloemfontein');
  expect(within(popup).getByText('In 1950').textContent).toBe('In 1950');
  expect(within(popup).getByText('1950').textContent).toBe('1950');
  expect(within(popup).getByText('Orange Free State').textContent).toBe(
    'Orange Free State'
  );
  within(popup).getByRole('button', { name: 'Add a pin here' });
  screen.getByRole('complementary', { name: 'Layers and filters' });
  screen.getByRole('region', { name: 'Map date' });
  expect(dateShown()).toBe('1950');
});

// PIN-05
it('shows three rows, each a name with its days under it, on 1995-01-01', async () => {
  await show(RangePage as typeof Page);

  const popup = screen.getByRole('dialog', { name: 'Pin details' });

  expect(within(popup).getByText('From 1990 to 2000').textContent).toBe(
    'From 1990 to 2000'
  );
  expect(
    within(popup)
      .getAllByRole('listitem')
      .map(row => row.textContent)
  ).toEqual([
    'Transvaal1 January 1990 – 26 April 1994',
    'Pretoria-Witwatersrand-Vereeniging27 April 1994 – 2 July 1995',
    'Gauteng3 July 1995 – 31 December 2000',
  ]);
  expect(dateShown()).toBe('1995');
});

it('does nothing but close the account menu on each of its items', async () => {
  await show(Page);
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  fireEvent.click(
    screen.getByRole('menuitem', { name: 'Sources and attributions' })
  );
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
  expect(screen.queryByRole('menu')).toBeNull();
});

// PIN-05
it('shows the loading state with a bar in place of the rows on its own route', async () => {
  await show(LoadingPage as typeof Page);

  const popup = screen.getByRole('dialog', { name: 'Pin details' });

  expect(popup.getAttribute('aria-busy')).toBe('true');
  expect(within(popup).queryByRole('heading')).toBeNull();
  expect(within(popup).queryByRole('listitem')).toBeNull();
  expect(
    within(popup)
      .getAllByTestId('loading-bar')
      .at(-1)
      ?.getAttribute('data-width')
  ).toBe('l');
  expect(dateShown()).toBe('1950');
});

it('shows the failed state on its own route', async () => {
  await show(FailedPage as typeof Page);
  expect(screen.getByText("Couldn't load this Pin").textContent).toBe(
    "Couldn't load this Pin"
  );
  screen.getByRole('button', { name: 'Try again' });
  expect(screen.queryByRole('listitem')).toBeNull();
});

// NFR-05
it('puts the details and the rows in the date sheet on a phone, with the Layers button and no Add button', async () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  await show(Page);

  const details = within(
    within(screen.getByRole('region', { name: 'Map date' })).getByRole(
      'group',
      { name: 'Pin details' }
    )
  );

  expect(details.getByText('Orange Free State').textContent).toBe(
    'Orange Free State'
  );
  screen.getByRole('button', { name: 'Layers and filters' });
  expect(screen.queryByRole('button', { name: 'Add a pin here' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});

// EXP-04
it('shows the name as a link on a desktop, with the span when no name is valid', async () => {
  await show(Place1790Page as typeof Page);

  const popup = screen.getByRole('dialog', { name: 'Pin details' });

  expect(within(popup).getByText('Port Elizabeth').tagName).toBe('BUTTON');
  expect(within(popup).getByText('1820–2021').className).toBe('small');
  within(popup).getByText('No boundary known on this date');
  expect(dateShown()).toBe('1790');
});

// EXP-04
it('shows the name on the Map date, with the Polity of the Place, in 2022', async () => {
  await show(Place2022Page as typeof Page);

  const popup = screen.getByRole('dialog', { name: 'Pin details' });

  expect(within(popup).getByText('Gqeberha').tagName).toBe('BUTTON');
  within(popup).getByText('Eastern Cape');
  expect(dateShown()).toBe('2022');
});

// EXP-04
it('shows "Name this place" as a link on a desktop for a Place with no name', async () => {
  await show(PlaceUnnamedPage as typeof Page);

  expect(
    within(screen.getByRole('dialog', { name: 'Pin details' })).getByText(
      'Name this place'
    ).tagName
  ).toBe('BUTTON');
  fireEvent.click(screen.getByRole('button', { name: 'Name this place' }));
});

// EXP-04
it('shows no line for a Place with no name in the date sheet on a phone', async () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  await show(PlaceUnnamedPage as typeof Page);

  const details = within(
    within(screen.getByRole('region', { name: 'Map date' })).getByRole(
      'group',
      { name: 'Pin details' }
    )
  );

  expect(details.queryByText('Name this place')).toBeNull();
  details.getByText('Example Street, Port Elizabeth');
});

// EXP-04
it('shows the Place line between the date and the address, as plain text, in the date sheet on a phone', async () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  await show(PlacePage as typeof Page);

  const details = within(
    within(screen.getByRole('region', { name: 'Map date' })).getByRole(
      'group',
      { name: 'Pin details' }
    )
  );

  expect(details.getByText('Port Elizabeth').tagName).toBe('P');
  expect(details.queryByRole('link')).toBeNull();
  expect(details.queryByRole('button', { name: 'Port Elizabeth' })).toBeNull();
  details.getByText('Example Street, Port Elizabeth');
  details.getByText('Cape of Good Hope');
});

// PIN-05, PIN-10
it('shows the inferred line and "Give a place" with no chain, add or edit on a desktop', async () => {
  await show(InferredPage as typeof Page);

  const popup = screen.getByRole('dialog', { name: 'Pin details' });

  within(popup).getByText('Place inferred from Birth, about 1850');
  within(popup).getByRole('button', {
    name: 'Give a place, Residence, in 1901',
  });
  fireEvent.click(within(popup).getByRole('button', { name: /Give a place/ }));
  expect(within(popup).queryByRole('button', { name: 'Edit' })).toBeNull();
  expect(
    within(popup).queryByRole('button', { name: 'Add a pin here' })
  ).toBeNull();
  expect(within(popup).queryByRole('list')).toBeNull();
  expect(dateShown()).toBe('1901');
});

// NFR-05
it('shows the inferred line as plain text in the date sheet on a phone, with no link', async () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  await show(InferredPage as typeof Page);

  const details = within(
    within(screen.getByRole('region', { name: 'Map date' })).getByRole(
      'group',
      { name: 'Pin details' }
    )
  );

  expect(
    details.getByText('Place inferred from Birth, about 1850').tagName
  ).toBe('P');
  expect(details.queryByRole('button', { name: /Give a place/ })).toBeNull();
});

it('titles each page', () => {
  expect([
    inferred.title,
    metadata.title,
    range.title,
    loading.title,
    failed.title,
    place.title,
    place1790.title,
    place2022.title,
    placeUnnamed.title,
  ]).toEqual([
    'Pin popup, inferred Place',
    'Pin popup',
    'Pin popup, range',
    'Pin popup, loading',
    'Pin popup, failed',
    'Pin popup, Place line',
    'Pin popup, Place line, 1790',
    'Pin popup, Place line, 2022',
    'Pin popup, Place line, no name',
  ]);
});
