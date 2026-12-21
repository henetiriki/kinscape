import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ prefetch: vi.fn(), push: vi.fn() }));
const { push } = router;

vi.mock('next/navigation', () => ({ useRouter: () => router }));

import { AccountMenu } from '@ks/features/map/components/AccountMenu';
import { personResult } from '@ks/lib/design/samples.mts';

beforeEach(() => {
  vi.clearAllMocks();
});

const open = () =>
  fireEvent.click(screen.getByRole('button', { name: /account/i }));

const setup = (props: { phone?: boolean } = {}) => {
  const onOpenSources = vi.fn();
  const onSignOut = vi.fn(() => Promise.resolve());

  render(
    <AccountMenu
      email='a@example.test'
      initial='A'
      onOpenSources={onOpenSources}
      onSignOut={onSignOut}
      {...props}
    />
  );

  return { onOpenSources, onSignOut };
};

// NFR-03
describe('AccountMenu on desktop', () => {
  // NFR-04
  it('shows the email, People, Export all data, Sources and attributions, and Sign out, and no backup', () => {
    setup();
    open();

    expect(
      screen.getByText('Signed in as').parentElement?.textContent
    ).toContain('a@example.test');
    expect(
      screen
        .getAllByRole('menuitem')
        .map(item => item.textContent)
        .join('|')
    ).toBe(
      'PeopleAdd and edit people|Export all dataJSON and GeoJSON|Sources and attributions|Sign out'
    );
    expect(screen.queryByText(/backup/i)).toBeNull();
    expect(screen.queryByRole('search')).toBeNull();
  });

  // PPL-01
  it('prefetches People, so a slow server shows its loading screen', () => {
    setup();

    expect(router.prefetch).toHaveBeenCalledWith('/people');
  });

  // PPL-01
  it('goes to People from People', () => {
    const { onOpenSources, onSignOut } = setup();

    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /^People/ }));
    expect(push).toHaveBeenCalledExactlyOnceWith('/people');
    expect(onOpenSources).not.toHaveBeenCalled();
    expect(onSignOut).not.toHaveBeenCalled();
  });

  // NFR-04
  it('clicks a detached download link to /data/export from Export all data', () => {
    const { onOpenSources, onSignOut } = setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clicked.push([
          this.getAttribute('href'),
          this.hasAttribute('download'),
        ]);
      });
    const clicked: [null | string, boolean][] = [];

    open();
    fireEvent.click(screen.getByRole('menuitem', { name: /^Export all data/ }));
    expect(clicked).toEqual([['/data/export', true]]);
    expect(document.querySelector('a[href="/data/export"]')).toBeNull();
    expect(onOpenSources).not.toHaveBeenCalled();
    expect(onSignOut).not.toHaveBeenCalled();
    click.mockRestore();
  });

  it('opens the Sources dialog from Sources and attributions', () => {
    const { onOpenSources, onSignOut } = setup();

    open();
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Sources and attributions' })
    );
    expect(onOpenSources).toHaveBeenCalledOnce();
    expect(onSignOut).not.toHaveBeenCalled();
  });

  it('signs out from Sign out', () => {
    const { onOpenSources, onSignOut } = setup();

    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(onSignOut).toHaveBeenCalledOnce();
    expect(onOpenSources).not.toHaveBeenCalled();
  });
});

describe('AccountMenu on a phone', () => {
  it('draws the search pill with the Avatar, which opens the menu', () => {
    setup({ phone: true });

    const pill = screen.getByRole('search');

    expect(screen.queryByRole('menu')).toBeNull();
    open();
    expect(pill.contains(screen.getByRole('menu'))).toBe(true);
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    // NFR-04
    expect(screen.queryByText(/export/i)).toBeNull();
  });

  // EXP-04, NFR-05
  it('lists the results of the search in the pill, over the Avatar', () => {
    const onPick = vi.fn();

    render(
      <AccountMenu
        email='a@example.test'
        initial='A'
        onOpenSources={vi.fn()}
        onSignOut={vi.fn(() => Promise.resolve())}
        phone
        search={{
          empty: 'No people or places match',
          onPick,
          results: [
            {
              heading: 'People',
              id: 'people',
              rows: [personResult('maria', 'Maria', 'Rossouw', '1850', '1920')],
            },
          ],
        }}
      />
    );
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Ross' },
    });
    expect(screen.getByRole('search')).toContainElement(
      screen.getByRole('listbox', { name: 'Search results' })
    );
    fireEvent.click(screen.getByText('Rossouw, Maria'));
    expect(onPick).toHaveBeenCalledOnce();
    screen.getByRole('button', { name: /account/i });
  });

  // PPL-01, NFR-05
  it('puts People first, with the look-up detail, and goes to People', () => {
    setup({ phone: true });
    open();

    const [people] = screen.getAllByRole('menuitem');

    expect(people.textContent).toBe('PeopleLook up the people in your Tree');
    fireEvent.click(people);
    expect(push).toHaveBeenCalledExactlyOnceWith('/people');
  });

  it('routes the items as on desktop', () => {
    const { onOpenSources, onSignOut } = setup({ phone: true });

    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(onSignOut).toHaveBeenCalledOnce();
    open();
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Sources and attributions' })
    );
    expect(onOpenSources).toHaveBeenCalledOnce();
  });
});

// NFR-03
describe('AccountMenu icons and form', () => {
  it('draws one named icon for each item', () => {
    setup();
    open();

    expect(
      screen
        .getAllByRole('menuitem')
        .map(item =>
          within(item)
            .getByRole('img', { hidden: true })
            .getAttribute('data-icon')
        )
    ).toStrictEqual(['people', 'export', 'document', 'signOut']);
  });

  // NFR-05
  it('gives the menu the phone form on a phone and no form on desktop', () => {
    const { unmount } = render(
      <AccountMenu
        email='a@example.test'
        initial='A'
        onOpenSources={vi.fn()}
        onSignOut={vi.fn(() => Promise.resolve())}
        phone
      />
    );

    expect(screen.getByTestId('menu-anchor').dataset.form).toBe('phone');
    unmount();
    setup();
    expect(screen.getByTestId('menu-anchor').dataset.form).toBeUndefined();
  });
});
