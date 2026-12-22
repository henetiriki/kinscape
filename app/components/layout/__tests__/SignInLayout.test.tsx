import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { SignInLayout } from '@ks/app/components/layout/SignInLayout';
import { breakpointQuery, layout } from '@ks/design/tokens.generated.ts';

const css = readFileSync(
  join(import.meta.dirname, '../SignInLayout.module.css'),
  'utf8'
);
const media = css.slice(css.indexOf('@media'));
const desktop = css.slice(0, css.indexOf('@media'));

// NFR-05
it('shows the hero and the form', () => {
  render(
    <SignInLayout hero={<p>hero</p>}>
      <form>form</form>
    </SignInLayout>
  );

  screen.getByText('hero');
  expect(screen.getByText('form').tagName).toBe('FORM');
});

// jsdom computes no CSS, so these read the stylesheet.
// NFR-05
it('sizes the desktop halves and form from the sign-in tokens', () => {
  for (const token of [
    'hero',
    'hero-min',
    'pane',
    'form',
    'pane-y',
    'pane-x',
  ]) {
    expect(desktop).toContain(`var(--layout-sign-in-${token})`);
  }
  expect(desktop).not.toMatch(/\d(?:\.\d+)?px/);
  expect(layout['sign-in'].form).toBe('360px');
  expect(layout['sign-in'].pane).toBe('432px');
});

it('stacks a hero of at least 180px above a form pane that does not grow', () => {
  expect(media.slice(0, media.indexOf('{'))).toBe(
    `@media ${breakpointQuery.phone} /* breakpoint: phone */ `
  );
  // A browser with no `dvh` keeps `vh`. A minifier drops a repeated property, so `@supports` holds `dvh`.
  expect(css).toMatch(
    /min-height: 100vh;\s*\}\s*@supports \(min-height: 100dvh\) \{\s*\.layout \{\s*min-height: 100dvh;/
  );
  expect(media).toMatch(/\.hero \{\s*flex: 1 0 auto/);
  expect(media).toContain('min-height: var(--layout-sign-in-hero-phone)');
  expect(media).toMatch(/\.pane \{[^}]*flex: none/);
  expect(layout['sign-in']['hero-phone']).toBe('180px');
  expect(media).toContain('flex-direction: column');
});

it('shows one wordmark per form', () => {
  expect(desktop).toMatch(/\.phoneMark \{\s*display: none/);
  expect(media).toMatch(/\.phoneMark \{\s*display: block/);
  expect(media).toMatch(/\.deskMark \{\s*display: none/);
});
