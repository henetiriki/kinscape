import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { Menu, MenuItem, MenuPanel } from '@ks/app/components/overlays/Menu';

const GROUPS = [
  [
    {
      detail: 'JSON and GeoJSON',
      icon: 'export',
      id: 'export',
      label: 'Export',
    },
    { icon: 'document', id: 'sources', label: 'Sources' },
  ],
  [
    { disabled: true, icon: 'signOut', id: 'out', label: 'Sign out' },
    { icon: 'info', id: 'about', label: 'About' },
  ],
] as const;

const MENU = {
  email: 'researcher@example.com',
  footer: 'Last backup: today, 02:00',
  groups: GROUPS.map(group => [...group]),
  initial: 'R',
};

const FORMS = [undefined, 'phone'] as const;

type Form = (typeof FORMS)[number];

const setup = (onSelect: (id: string) => void = vi.fn(), form?: Form) => {
  render(<Menu {...MENU} form={form} onSelect={onSelect} />);

  return {
    avatar: screen.getByRole('button', { name: 'Account menu' }),
    onSelect,
  };
};

const open = (form?: Form) => {
  const made = setup(vi.fn(), form);

  fireEvent.click(made.avatar);

  return made;
};

const items = () => screen.getAllByRole('menuitem');
const EXPORT = /^Export/;

const item = (name: RegExp | string) => screen.getByRole('menuitem', { name });

/** Checks that the menuitem `focused` has focus, then sends it the key. */
const key = (name: string, focused: RegExp | string) => {
  const target = item(focused);

  expect(target).toHaveFocus();
  fireEvent.keyDown(target, { key: name });
};

// NFR-05, NFR-06
it('is a button named "Account menu" with the initial, haspopup and expanded', () => {
  const { avatar } = setup();

  expect(avatar.textContent).toBe('R');
  expect(avatar.getAttribute('aria-haspopup')).toBe('menu');
  expect(avatar.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('menu')).toBeNull();
});

it('opens a menu named "Account" and focuses its first item', () => {
  const { avatar } = open();

  expect(avatar.getAttribute('aria-expanded')).toBe('true');
  screen.getByRole('menu', { name: 'Account' });
  expect(items()[0]).toHaveFocus();
  screen.getByText('researcher@example.com');
  screen.getByText('Last backup: today, 02:00');
});

it('keeps the header and footer out of the menu, so arrow keys skip them', () => {
  open();

  const menu = screen.getByRole('menu');

  expect(menu.contains(screen.getByText('Signed in as'))).toBe(false);
  expect(menu.contains(screen.getByText('Last backup: today, 02:00'))).toBe(
    false
  );
  expect(items().map(item => item.textContent)).toEqual([
    'ExportJSON and GeoJSON',
    'Sources',
    'Sign out',
    'About',
  ]);
});

it('moves with the arrow keys and wraps at both ends', () => {
  open();
  key('ArrowDown', EXPORT);
  expect(items()[1]).toHaveFocus();
  key('ArrowUp', 'Sources');
  key('ArrowUp', EXPORT);
  expect(items()[3]).toHaveFocus();
  key('ArrowDown', 'About');
  expect(items()[0]).toHaveFocus();
});

it('keeps a disabled item in the key order, aria-disabled, and does nothing on Enter', () => {
  const { onSelect } = open();

  key('ArrowDown', EXPORT);
  key('ArrowDown', 'Sources');
  expect(items()[2]).toHaveFocus();
  expect(items()[2].getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(items()[2]);
  expect(onSelect).not.toHaveBeenCalled();
  screen.getByRole('menu');
});

it('focuses the Avatar, closes, then runs onSelect', () => {
  const focused: boolean[] = [];
  const { avatar } = setup(() =>
    focused.push(
      screen.getByRole('button', { name: 'Account menu' }).matches(':focus')
    )
  );

  fireEvent.click(avatar);
  key('ArrowDown', EXPORT);

  const sources = item('Sources');

  expect(sources).toHaveFocus();
  fireEvent.click(sources);

  expect(focused).toEqual([true]);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('closes on Esc with focus on the Avatar, and the Esc goes no further', () => {
  const { avatar } = open();
  const outer = vi.fn();

  document.addEventListener('keydown', outer);

  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Escape',
  });

  act(() => {
    items()[0].dispatchEvent(event);
  });
  document.removeEventListener('keydown', outer);

  expect(event.defaultPrevented).toBe(true);
  expect(outer).not.toHaveBeenCalled();
  expect(screen.queryByRole('menu')).toBeNull();
  expect(avatar).toHaveFocus();
});

it('closes on Tab, and ignores other keys', () => {
  open();
  key('a', EXPORT);
  screen.getByRole('menu');
  key('Tab', EXPORT);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('closes on a press outside, not on one inside, and stops listening once closed', () => {
  const { avatar } = open();

  fireEvent.pointerDown(items()[0]);
  screen.getByRole('menu');
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.click(avatar);
  fireEvent.click(avatar);
  expect(screen.queryByRole('menu')).toBeNull();
});

// NFR-03
it('draws no footer line when there is no footer, and the groups stay', () => {
  const bare = { ...MENU, footer: undefined };
  const { container } = render(<MenuPanel {...bare} />);

  expect(container.textContent).toBe(
    'Signed in asresearcher@example.comExportJSON and GeoJSONSourcesSign outAbout'
  );
  expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(
    ['ExportJSON and GeoJSON', 'Sources', 'Sign out', 'About']
  );
  // eslint-disable-next-line testing-library/prefer-presence-queries, testing-library/no-node-access -- the test checks that no node follows the menu
  expect(screen.getByRole('menu').nextElementSibling).toBeNull();
});

// NFR-03
it('opens a Menu with no footer and the same items', () => {
  const bare = { ...MENU, footer: undefined };

  render(<Menu {...bare} onSelect={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(items()).toHaveLength(4);
  // eslint-disable-next-line testing-library/prefer-presence-queries, testing-library/no-node-access -- the test checks that no node follows the menu
  expect(screen.getByRole('menu').nextElementSibling).toBeNull();
});

// NFR-03
it('sets data-form on the anchor and the drop only in the phone form', () => {
  render(<Menu {...MENU} form='phone' onSelect={vi.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(
    ['menu-anchor', 'menu-drop'].map(id =>
      screen.getByTestId(id).getAttribute('data-form')
    )
  ).toEqual(['phone', 'phone']);
});

it('sets no data-form without a form', () => {
  render(<Menu {...MENU} onSelect={vi.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(
    ['menu-anchor', 'menu-drop'].map(id =>
      screen.getByTestId(id).hasAttribute('data-form')
    )
  ).toEqual([false, false]);
});

it.each(FORMS)(
  'moves with arrows, closes on Esc, Tab and outside press (%s)',
  form => {
    const { avatar } = open(form);

    key('ArrowDown', EXPORT);
    expect(items()[1]).toHaveFocus();
    key('Escape', 'Sources');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(avatar).toHaveFocus();
    fireEvent.click(avatar);
    key('Tab', EXPORT);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(avatar);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  }
);

it('draws a panel inert, with one item hovered', () => {
  render(<MenuPanel {...MENU} hovered='sources' inert />);

  expect(screen.getByTestId('menu-wrapper').hasAttribute('inert')).toBe(true);
  expect(
    screen
      .getAllByRole('menuitem', { hidden: true })
      .filter(item => item.hasAttribute('data-state'))
      .map(item => item.textContent)
  ).toEqual(['Sources']);
});

it('draws a lone item in a state, without a handler', () => {
  render(<MenuItem entry={GROUPS[0][1]} state='focus' />);
  fireEvent.click(screen.getByRole('menuitem'));
  expect(screen.getByRole('menuitem').getAttribute('data-state')).toBe('focus');
});

const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
  );

// NFR-05
it('sets aria-disabled and tabindex -1 on an item, aria-disabled only when disabled', () => {
  render(
    <>
      <MenuItem entry={GROUPS[0][1]} />
      <MenuItem entry={GROUPS[1][0]} />
    </>
  );

  const [enabled, disabled] = screen.getAllByRole('menuitem');

  expect(enabled.hasAttribute('aria-disabled')).toBe(false);
  expect(disabled.getAttribute('aria-disabled')).toBe('true');
  expect(enabled.getAttribute('tabindex')).toBe('-1');
  expect(disabled.getAttribute('tabindex')).toBe('-1');
});

// NFR-03
it('sets an empty data-detail only on an item with a detail', () => {
  render(
    <>
      <MenuItem entry={GROUPS[0][0]} />
      <MenuItem entry={GROUPS[0][1]} />
    </>
  );

  const [withDetail, without] = screen.getAllByRole('menuitem');

  expect(withDetail.getAttribute('data-detail')).toBe('');
  expect(without.hasAttribute('data-detail')).toBe(false);
});

// NFR-03
it('draws the detail as its own line, and no detail line without one', () => {
  const { container } = render(<MenuItem entry={GROUPS[0][1]} />);

  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the test checks that no detail line exists
  expect(container.querySelector('.detail')).toBeNull();

  render(<MenuItem entry={GROUPS[0][0]} />);

  expect(screen.getByText('JSON and GeoJSON').className).toContain('detail');
});

// NFR-03
it('puts one divider between the groups, none before the first group', () => {
  render(<MenuPanel {...MENU} />);

  const dividers = within(screen.getByRole('menu')).getAllByRole('separator');

  expect(dividers).toHaveLength(1);
  expect(follows(item('Sources'), dividers[0])).toBe(true);
  expect(follows(dividers[0], item('Sign out'))).toBe(true);
});

// NFR-03
it('draws the footer in the caption and footer looks', () => {
  render(<MenuPanel {...MENU} />);

  const { className } = screen.getByText('Last backup: today, 02:00');

  expect(className).toContain('caption');
  expect(className).toContain('footer');
});

// NFR-03
it('sets data-state hover on the hovered item only', () => {
  render(<MenuPanel {...MENU} hovered='sources' />);

  expect(item('Sources').getAttribute('data-state')).toBe('hover');
  expect(item(EXPORT).hasAttribute('data-state')).toBe(false);
});

// NFR-05
it('keeps the page from scrolling on ArrowDown and ArrowUp, not on other keys', () => {
  open();

  expect(fireEvent.keyDown(items()[0], { key: 'ArrowDown' })).toBe(false);
  expect(fireEvent.keyDown(items()[1], { key: 'ArrowUp' })).toBe(false);
  expect(fireEvent.keyDown(items()[0], { key: 'a' })).toBe(true);
});
