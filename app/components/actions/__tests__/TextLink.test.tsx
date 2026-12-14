import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';

import { TextLink } from '@ks/app/components/actions/TextLink';

const css = readFileSync(
  join(process.cwd(), 'app/components/actions/TextLink.module.css'),
  'utf8'
);

// The formatter wraps a long declaration, so the tests compare the text without white space.
const squash = (text: string) => text.replace(/\s+/g, '');

// NFR-06
it('gives the button form a touch-size minimum height', () => {
  const button = /\.textLink:where\(button\) \{[^}]*\}/.exec(css)![0];

  expect(button).toContain('min-height: var(--size-touch)');
  expect(/\.textLink \{[^}]*\}/.exec(css)![0]).not.toContain('min-height');
});

// NFR-05, NFR-06
it('gives an enabled link a centred touch-size hit area, and the disabled text none', () => {
  const link = /\.textLink \{[^}]*\}/.exec(css)![0];
  const before = /\.textLink::before \{[^}]*\}/.exec(css)![0];

  expect(link).toContain('position: relative');
  expect(link).toContain(
    "composes: hitAreaBox from '@ks/app/components/foundation/hit-area.module.css'"
  );
  expect(before).toContain('min-width: var(--size-touch)');
  // A hidden link keeps the `max` function in its computed style, and the snapshot export refuses it.
  expect(link).not.toContain('max(');
  expect(before).not.toContain('max(');
  expect(css).toMatch(
    /\.textLink\[aria-disabled='true'\]::before \{\s*content: none/
  );
});

// NFR-05, NFR-06
it('gives each line of an anchor a touch-size hit area, and the button and disabled text none', () => {
  const anchor = squash(/\.anchor \{[^}]*\}/.exec(css)![0]);

  // A whole pixel: half a pixel of padding moves the text of a small link by 1px.
  expect(anchor).toContain(squash('--line-box: 1em; /* local: shape */'));
  expect(anchor).not.toContain('--pad-step');
  expect(anchor).toContain(
    squash(
      'padding-block: round(up, (var(--size-touch) - var(--line-box)) / 2, 1px)'
    )
  );
  expect(css).toContain(
    "composes: ringInner from '@ks/app/components/foundation/focus.module.css'"
  );
  expect(css).not.toMatch(/\.textLink \{[^}]*padding/);
});

// NFR-05: a link that is a flex item is a block, and its padding adds height to the row.
it('cancels the padding of an anchor with a negative margin, so a link that is a block keeps its height', () => {
  const anchor = squash(/\.anchor \{[^}]*\}/.exec(css)![0]);

  expect(anchor).toContain(
    squash(
      'margin-block: calc(-1 * round(up, (var(--size-touch) - var(--line-box)) / 2, 1px))'
    )
  );
});

// NFR-06
it('puts the focus ring on the label of an anchor, so the ring keeps the size of the text', () => {
  const ring = readFileSync(
    join(process.cwd(), 'app/components/foundation/focus.module.css'),
    'utf8'
  );

  expect(ring).toMatch(
    /\.ringInner:is\(:focus-visible, \[data-state='focus'\]\) > span \{[^}]*outline: var\(--focus-width\) solid var\(--focus-ring\);[^}]*outline-offset: var\(--focus-offset\);/
  );
  render(
    <TextLink href='#a' state='focus'>
      Attributions
    </TextLink>
  );
  expect(
    screen.getByRole('link', { name: 'Attributions' }).firstElementChild
      ?.tagName
  ).toBe('SPAN');
});

it('keeps the ring on the button, and the disabled text has no label span', () => {
  render(
    <>
      <TextLink onClick={vi.fn()}>Go</TextLink>
      <TextLink disabled>Off</TextLink>
    </>
  );
  // eslint-disable-next-line testing-library/prefer-presence-queries, testing-library/no-node-access -- the test checks that the button has no child element
  expect(screen.getByRole('button').firstElementChild).toBeNull();
  // eslint-disable-next-line testing-library/prefer-presence-queries, testing-library/no-node-access -- the test checks that the text has no child element
  expect(screen.getByText('Off').firstElementChild).toBeNull();
  expect(css).toMatch(
    /\.button \{[^}]*composes: ring from '@ks\/app\/components\/foundation\/focus\.module\.css'/
  );
});

// NFR-06
it('is a link with a given state', () => {
  render(
    <TextLink href='#sources' state='focus'>
      Attributions
    </TextLink>
  );

  const link = screen.getByRole('link', { name: 'Attributions' });

  expect(link.getAttribute('href')).toBe('#sources');
  expect(link.dataset.state).toBe('focus');
});

it('has a small size, also when disabled', () => {
  render(
    <>
      <TextLink href='#a' size='small'>
        Live
      </TextLink>
      <TextLink disabled size='small'>
        Off
      </TextLink>
    </>
  );

  expect(screen.getByRole('link', { name: 'Live' }).dataset.size).toBe('small');
  expect(screen.getByText('Off').dataset.size).toBe('small');
});

it('is a button with onClick and no href', () => {
  const onClick = vi.fn();

  render(
    <TextLink onClick={onClick} size='small' state='hover'>
      Go to 1901
    </TextLink>
  );

  const button = screen.getByRole('button', { name: 'Go to 1901' });

  fireEvent.click(button);

  expect(onClick).toHaveBeenCalledOnce();
  expect(button.getAttribute('type')).toBe('button');
  expect(button.dataset.size).toBe('small');
  expect(button.dataset.state).toBe('hover');
  expect(screen.queryByRole('link')).toBeNull();
});

it('passes the other attributes to the button, except those only an anchor has', () => {
  render(
    <TextLink
      aria-describedby='message'
      id='fix'
      onClick={vi.fn()}
      rel='noreferrer'
      target='_blank'>
      Go to 1901
    </TextLink>
  );

  const button = screen.getByRole('button', { name: 'Go to 1901' });

  expect(button.getAttribute('aria-describedby')).toBe('message');
  expect(button.id).toBe('fix');
  expect(button.hasAttribute('target')).toBe(false);
  expect(button.hasAttribute('rel')).toBe(false);
});

it('is a link when it has an href, also with onClick', () => {
  const onClick = vi.fn();

  render(
    <TextLink href='#sources' onClick={onClick}>
      Attributions
    </TextLink>
  );

  const link = screen.getByRole('link', { name: 'Attributions' });

  fireEvent.click(link);
  expect(onClick).toHaveBeenCalledOnce();
  expect(link.getAttribute('href')).toBe('#sources');
  expect(screen.queryByRole('button')).toBeNull();
});

// The CSS reads both names: `textLink` is the shared look, `button` and `anchor` the form.
it('keeps the shared and the form class names on a button and on an anchor', () => {
  render(
    <>
      <TextLink onClick={vi.fn()}>Go</TextLink>
      <TextLink href='#a'>Live</TextLink>
    </>
  );

  expect(screen.getByRole('button', { name: 'Go' }).className).toBe(
    'textLink button'
  );
  expect(screen.getByRole('link', { name: 'Live' }).className).toBe(
    'textLink anchor'
  );
});

it('keeps each anchor-only attribute off the button', () => {
  render(
    <TextLink
      download='a.txt'
      hrefLang='af'
      media='print'
      onClick={vi.fn()}
      ping='/ping'
      referrerPolicy='no-referrer'>
      Go to 1901
    </TextLink>
  );

  const button = screen.getByRole('button', { name: 'Go to 1901' });

  for (const name of [
    'download',
    'hreflang',
    'media',
    'ping',
    'referrerpolicy',
  ])
    expect(button.hasAttribute(name)).toBe(false);
});

it('is plain text marked disabled when disabled', () => {
  render(<TextLink disabled>Attributions</TextLink>);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getByText('Attributions').getAttribute('aria-disabled')).toBe(
    'true'
  );
});
