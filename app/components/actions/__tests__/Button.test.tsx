import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { Button } from '@ks/app/components/actions/Button';
import { IconButton } from '@ks/app/components/actions/IconButton';

// NFR-06
it('is a secondary button that does not submit a form unless asked', () => {
  render(<Button>Copy chain</Button>);

  const button = screen.getByRole('button', { name: 'Copy chain' });

  expect(button.className).toBe('btn btnSecondary');
  expect(button.getAttribute('type')).toBe('button');
});

it('is primary on request, shows a given state and can be disabled', () => {
  render(
    <Button disabled state='hover' variant='primary'>
      Sign in
    </Button>
  );

  const button = screen.getByRole('button', {
    name: 'Sign in',
  }) as HTMLButtonElement;

  expect(button.className).toContain('btnPrimary');
  expect(button.dataset.state).toBe('hover');
  expect(button.disabled).toBe(true);
});

it('sets the height, width, shape and icon of a button from its props', () => {
  render(
    <>
      <Button full icon='copy' size='xs'>
        Copy chain
      </Button>
      <Button icon='play' round size='l' variant='primary'>
        Play
      </Button>
    </>
  );

  const xs = screen.getByRole('button', { name: 'Copy chain' });
  const play = screen.getByRole('button', { name: 'Play' });

  expect(xs.dataset.size).toBe('xs');
  expect(xs.dataset.full).toBe('true');
  expect(xs.dataset.iconOnly).toBeUndefined();
  expect(play.dataset.round).toBe('true');
});

// NFR-05, NFR-06
it('lets the label wrap with `wrap`, and not otherwise', () => {
  render(
    <>
      <Button wrap>Looking up…</Button>
      <Button>Look up</Button>
    </>
  );

  expect(screen.getByRole('button', { name: 'Looking up…' }).dataset.wrap).toBe(
    'true'
  );
  expect(
    screen.getByRole('button', { name: 'Look up' }).dataset.wrap
  ).toBeUndefined();
});

it('names an icon-only button, and the type check rejects one without a name', () => {
  render(
    <Button icon='play' label='Play through time' round variant='primary' />
  );

  const button = screen.getByRole('button', { name: 'Play through time' });

  expect(button.dataset.iconOnly).toBe('true');
  expect(button.textContent).toBe('');

  // @ts-expect-error An icon-only Button needs a label (NFR-06).
  render(<Button icon='play' />);
});

// PPL-01
it('draws a link with the button look when it has an href', () => {
  render(
    <Button href='/people' icon='copy' variant='primary'>
      See all people
    </Button>
  );

  const link = screen.getByRole('link', { name: 'See all people' });

  expect(link.tagName).toBe('A');
  expect(link.getAttribute('href')).toBe('/people');
  expect(link.className).toBe('btn btnPrimary');
  expect(link.hasAttribute('type')).toBe(false);
  expect(within(link).getAllByRole('img', { hidden: true })).not.toHaveLength(
    0
  );
  expect(screen.queryByRole('button')).toBeNull();
});

// PPL-01
it('rejects disabled on a link at type check', () => {
  render(
    // @ts-expect-error A link cannot be disabled.
    <Button disabled href='/people'>
      Cancel
    </Button>
  );

  expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
    'href',
    '/people'
  );
});

// NFR-06
it('shows the busy text and a spinner, and is disabled while busy', () => {
  const onClick = vi.fn();

  render(
    <Button busy='Saving…' icon='copy' onClick={onClick}>
      Save
    </Button>
  );

  const button = screen.getByRole('button', {
    name: 'Saving…',
  }) as HTMLButtonElement;

  expect(button.disabled).toBe(true);
  expect(button.getAttribute('aria-busy')).toBe('true');
  expect(button.textContent).toBe('Saving…');
  expect(within(button).getAllByRole('img', { hidden: true })).toHaveLength(1);
  expect(within(button).getByRole('img', { hidden: true }).dataset.icon).toBe(
    'spinner'
  );
  fireEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
});

it('shows the label and no busy mark when it is not busy', () => {
  render(<Button busy={undefined}>Save</Button>);

  const button = screen.getByRole('button', {
    name: 'Save',
  }) as HTMLButtonElement;

  expect(button.disabled).toBe(false);
  expect(button.hasAttribute('aria-busy')).toBe(false);
});

it('rejects busy on a link and on an icon-only button at type check', () => {
  render(
    <>
      {/* @ts-expect-error A link cannot be busy. */}
      <Button busy='Saving…' href='/people'>
        Cancel
      </Button>
      {/* @ts-expect-error An icon-only Button cannot be busy. */}
      <Button busy='Saving…' icon='play' label='Play' />
    </>
  );

  expect(screen.getByRole('link')).toHaveAttribute('href', '/people');
});

it('sets round only on request, and shows the given icon when it is not busy', () => {
  render(
    <>
      <Button icon='copy'>Copy chain</Button>
      <Button icon='play' round>
        Play
      </Button>
    </>
  );

  const copy = screen.getByRole('button', { name: 'Copy chain' });

  expect(copy.hasAttribute('data-round')).toBe(false);
  expect(within(copy).getByRole('img', { hidden: true }).dataset.icon).toBe(
    'copy'
  );
  expect(screen.getByRole('button', { name: 'Play' }).dataset.round).toBe(
    'true'
  );
});

it('names an icon button and passes clicks on', () => {
  const onClick = vi.fn();

  render(
    <IconButton label='Zoom in' onClick={onClick}>
      +
    </IconButton>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  expect(onClick).toHaveBeenCalledOnce();
});
