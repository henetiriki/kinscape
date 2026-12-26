import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { NoticeCard } from '@ks/app/components/feedback/NoticeCard';

// NFR-06
it('is a status that never takes focus, with its buttons in reading order', () => {
  const calls: string[] = [];

  render(
    <NoticeCard
      actions={[
        { label: 'Jump to 1898', onClick: () => calls.push('jump') },
        { label: 'Clear filters' },
      ]}
      icon='place'
      title='No pins in 1901'>
      Nobody in your filters is pinned to this date.
    </NoticeCard>
  );

  const card = screen.getByRole('status');

  expect(card.hasAttribute('tabindex')).toBe(false);
  expect(card.hasAttribute('aria-live')).toBe(false);
  expect(card.textContent).toBe(
    'No pins in 1901Nobody in your filters is pinned to this date.Jump to 1898Clear filters'
  );
  expect(
    screen.getAllByRole('button').map(button => button.textContent)
  ).toEqual(['Jump to 1898', 'Clear filters']);
  fireEvent.click(screen.getByRole('button', { name: 'Jump to 1898' }));
  expect(calls).toEqual(['jump']);
  expect(screen.queryByRole('progressbar')).toBeNull();
});

// PPL-01
it('draws an action with an href as a link and one without as a button', () => {
  render(
    <NoticeCard
      actions={[
        { href: '/people', label: 'See all people' },
        { label: 'Hide' },
      ]}
      title='No match'>
      Nobody has this name.
    </NoticeCard>
  );

  const link = screen.getByRole('link', { name: 'See all people' });

  expect(link.getAttribute('href')).toBe('/people');
  expect(link.className).toContain('btnPrimary');
  expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual([
    'Hide',
  ]);
});

it('draws the plain, phone and large forms', () => {
  const { rerender } = render(<NoticeCard title='Title'>Line</NoticeCard>);
  const card = () => screen.getByRole('status');

  expect(within(card()).queryByRole('img', { hidden: true })).toBeNull();
  expect(within(card()).queryByRole('button', { hidden: true })).toBeNull();

  rerender(
    <NoticeCard actions={[{ label: 'Go' }]} phone title='Title'>
      Line
    </NoticeCard>
  );
  expect(card().hasAttribute('data-phone')).toBe(true);

  rerender(
    <NoticeCard icon='place' size='large' title='Title'>
      Line
    </NoticeCard>
  );
  expect(card().getAttribute('data-size')).toBe('large');
  expect(
    within(card()).getByRole('img', { hidden: true }).getAttribute('data-size')
  ).toBe('l');
});

it('announces politely in its loading form and follows the value', () => {
  const { rerender } = render(
    <NoticeCard progress={45} title='Loading the map'>
      Every border loads once.
    </NoticeCard>
  );
  const bar = () =>
    screen.getByRole('progressbar', { name: 'Loading the map' });

  expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
  expect(bar().getAttribute('aria-valuenow')).toBe('45');

  rerender(
    <NoticeCard progress={80} title='Loading the map'>
      Every border loads once.
    </NoticeCard>
  );
  expect(bar().getAttribute('aria-valuenow')).toBe('80');
});

// NFR-06
it('draws the first action primary and the second secondary', () => {
  render(
    <NoticeCard actions={[{ label: 'Go' }, { label: 'Hide' }]} title='Title'>
      Line
    </NoticeCard>
  );

  const first = screen.getByRole('button', { name: 'Go' });
  const second = screen.getByRole('button', { name: 'Hide' });

  expect(first.className).toContain('btnPrimary');
  expect(first.className).not.toContain('btnSecondary');
  expect(second.className).toContain('btnSecondary');
  expect(second.className).not.toContain('btnPrimary');
});

it('marks the phone and loading forms by data attributes and leaves the plain form unmarked', () => {
  const { rerender } = render(
    <NoticeCard phone progress={10} title='Title'>
      Line
    </NoticeCard>
  );

  expect(screen.getByRole('status').getAttribute('data-phone')).toBe('true');
  expect(screen.getByRole('status').getAttribute('data-progress')).toBe('true');

  rerender(<NoticeCard title='Title'>Line</NoticeCard>);
  expect(screen.getByRole('status').hasAttribute('data-phone')).toBe(false);
  expect(screen.getByRole('status').hasAttribute('data-progress')).toBe(false);
});

// MAP-03
it('draws Close only with onClose, calls it on a press and takes no focus', () => {
  const calls: string[] = [];
  const { rerender } = render(
    <NoticeCard onClose={() => calls.push('close')} title='Title'>
      Line
    </NoticeCard>
  );

  expect(document.activeElement).toBe(document.body);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(calls).toEqual(['close']);

  rerender(<NoticeCard title='Title'>Line</NoticeCard>);
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
});

it('draws a medium icon unless the card is large', () => {
  render(
    <NoticeCard icon='place' title='Title'>
      Line
    </NoticeCard>
  );

  expect(
    screen.getByRole('img', { hidden: true }).getAttribute('data-size')
  ).toBe('m');
});
