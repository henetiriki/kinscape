import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const shell = vi.hoisted(() => vi.fn());

vi.mock('@ks/app/@map/MapWithPins', () => ({
  MapWithPins: (props: {
    contested: unknown[];
    coverage: unknown[];
    districts: unknown[];
    email: string;
    initial: string;
    onSignOut: unknown;
    sources: unknown[];
  }) => {
    shell(props);

    return <div data-testid='map-shell' />;
  },
}));

import { session } from '@ks/__tests__/session-page-mocks';
import MapSlot from '@ks/app/@map/page';
import { signOutAction } from '@ks/app/sign-in/actions';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { districtDays } from '@ks/lib/domain/map/districts.mts';
import { appData } from '@ks/server/boundaries/app-data';

beforeEach(() => {
  vi.clearAllMocks();
});

// NFR-03
describe('the map slot page', () => {
  it('renders the map with the sources and coverage from the data folder', async () => {
    session.mockResolvedValue({ accountId: 'a', email: 'a@example.test' });

    render(await MapSlot());

    screen.getByTestId('map-shell');
    expect(shell.mock.calls[0][0].sources.length).toBeGreaterThan(0);
    expect(shell.mock.calls[0][0].coverage.length).toBeGreaterThan(0);
  });

  // BND-04
  it('passes the days of the four contested areas of the data', async () => {
    session.mockResolvedValue({ accountId: 'a', email: 'a@example.test' });

    render(await MapSlot());

    expect(
      shell.mock.calls[0][0].contested.toSorted(
        (a: { validFrom: number }, b: { validFrom: number }) =>
          a.validFrom - b.validFrom
      )
    ).toEqual([
      { validFrom: toDay('1843-05-12'), validTo: toDay('1843-08-08') },
      { validFrom: toDay('1880-12-16'), validTo: toDay('1881-08-08') },
      { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
      { validFrom: toDay('1900-09-01'), validTo: toDay('1902-05-31') },
    ]);
  });

  // BND-11
  it('passes the days of the districts of the data', async () => {
    session.mockResolvedValue({ accountId: 'a', email: 'a@example.test' });

    render(await MapSlot());

    const [{ districts }] = shell.mock.calls[0];

    expect(districts).toEqual(districtDays(appData().boundaries));
    expect(districts.length).toBeGreaterThan(0);
  });

  it("passes the session's email, its upper-case first letter and the sign-out action", async () => {
    session.mockResolvedValue({ accountId: 'a', email: 'ada@example.test' });

    render(await MapSlot());

    expect(shell.mock.calls[0][0].email).toBe('ada@example.test');
    expect(shell.mock.calls[0][0].initial).toBe('A');
    expect(shell.mock.calls[0][0].onSignOut).toBe(signOutAction);
  });

  // NFR-02
  it('asks for the boundary file and the label font before the scripts run', async () => {
    session.mockResolvedValue({ accountId: 'a', email: 'a@example.test' });

    render(await MapSlot());

    // React moves each link to the <head>.
    const links = [
      // eslint-disable-next-line testing-library/no-node-access -- a <link> has no role
      ...document.head.querySelectorAll('link[rel="preload"]'),
    ].map(link => [
      link.getAttribute('href'),
      link.getAttribute('as'),
      link.getAttribute('crossorigin'),
    ]);

    expect(links).toEqual([
      ['/map/polities.geojson', 'fetch', 'anonymous'],
      ['/glyphs/Public Sans SemiBold/0-255.pbf', 'fetch', 'anonymous'],
    ]);
  });

  it('sends a visitor with no valid session to the sign-in page', async () => {
    session.mockResolvedValue(undefined);

    await expect(MapSlot()).rejects.toThrow('redirect:/sign-in');
    expect(shell).not.toHaveBeenCalled();
  });
});
