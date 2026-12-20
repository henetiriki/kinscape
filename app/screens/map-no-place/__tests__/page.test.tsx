import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import LegendPage, {
  metadata as legend,
} from '@ks/app/screens/map-no-place/legend/page';
import LongListPage, {
  metadata as longList,
} from '@ks/app/screens/map-no-place/list/long/page';
import ListPage, {
  metadata as list,
} from '@ks/app/screens/map-no-place/list/page';
import OceanPage, {
  metadata as ocean,
} from '@ks/app/screens/map-no-place/ocean/page';
import Page, { metadata } from '@ks/app/screens/map-no-place/page';
import PersonPage, {
  metadata as person,
} from '@ks/app/screens/map-no-place/person/page';
import UnmappedPage, {
  metadata as unmapped,
} from '@ks/app/screens/map-no-place/unmapped/page';

const phone = vi.hoisted(() => ({ value: false }));

vi.mock('@ks/app/components/foundation/usePhone', () => ({
  PHONE: '(max-width: 767px)',
  usePhone: () => phone.value,
}));
vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

// PIN-10
it('shows the map frame with the tabbed panel of the boards', async () => {
  render(await Page());

  screen.getByRole('complementary', { name: 'Layers and filters' });
  screen.getByRole('region', { name: 'Map date' });
  expect(screen.queryByText('Inferred place')).toBeNull();
});

// PIN-10
it('shows the legend with "Inferred place" and each row, and no Boundaries group', async () => {
  render(await LegendPage());

  const panel = within(
    screen.getByRole('complementary', { name: 'Layers and filters' })
  );

  panel.getByText('Inferred place');
  panel.getByText('Contested claim');
  panel.getByRole('group', { name: 'Pins' });
  expect(panel.queryByRole('group', { name: 'Boundaries' })).toBeNull();
});

// PIN-10
it('shows the legend row "No known place"', async () => {
  render(await LegendPage());

  const panel = within(
    screen.getByRole('complementary', { name: 'Layers and filters' })
  );

  expect(panel.getByText('No known place').textContent).toBe('No known place');
});

// PIN-10
it('shows the ocean group of 3 Pins on the map frame, as a span with no button', async () => {
  render(await OceanPage());

  screen.getByRole('img', { name: 'No known place · 3 Pins' });
  expect(screen.queryByRole('button', { name: /No known place/ })).toBeNull();
  expect(screen.getByTestId('placed-at').style.left).toBe('720px');
  expect(screen.getByTestId('placed-at').style.top).toBe('240px');
});

// PIN-10
it('shows the ocean list of 3 rows beside the group', async () => {
  render(await ListPage());

  expect(screen.getAllByRole('button', { name: /^Give a place/ })).toHaveLength(
    3
  );
});

// NFR-05
it('shows the ocean list of 5 rows in the sheet on a phone, with no "Give a place"', async () => {
  phone.value = true;
  try {
    render(await ListPage());
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /^Give a place/ })).toBeNull();
    screen.getByRole('button', { name: 'No known place · 5 Pins' });
  } finally {
    phone.value = false;
  }
});

// PIN-10
it('shows the long ocean list of 12 rows', async () => {
  render(await LongListPage());

  expect(screen.getAllByRole('button', { name: /^Give a place/ })).toHaveLength(
    12
  );
});

// PIN-10
it('shows the Person panel of Maria with a Death that has an inferred Place', async () => {
  render(await PersonPage());

  const panel = within(
    screen.getByRole('complementary', { name: 'Person panel' })
  );

  panel.getByRole('heading', { name: 'Maria Rossouw' });
  expect(
    panel.getAllByText('Place inferred from Birth, about 1850')
  ).toHaveLength(2);
  expect(panel.queryByText('No known place', { exact: false })).toBeNull();
});

// PIN-10
it('shows the Person panel of Anna with two Unmapped pins', async () => {
  render(await UnmappedPage());

  const panel = within(
    screen.getByRole('complementary', { name: 'Person panel' })
  );

  panel.getByRole('heading', { name: 'Anna Rossouw' });
  expect(
    panel.getAllByText('No known place: shown off the coast')
  ).toHaveLength(2);
});

it('titles each page', () => {
  expect([
    metadata.title,
    legend.title,
    list.title,
    longList.title,
    ocean.title,
    person.title,
    unmapped.title,
  ]).toEqual([
    'Map, inferred Pin',
    'Map, legend, inferred place',
    'Map, ocean list',
    'Map, ocean list, long',
    'Map, ocean group',
    'Map, Person panel, inferred place',
    'Map, Person panel, Unmapped pins',
  ]);
});
