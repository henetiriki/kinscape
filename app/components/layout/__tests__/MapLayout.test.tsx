import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';

import { MapLayout } from '@ks/app/components/layout/MapLayout';

const css = readFileSync(
  join(import.meta.dirname, '../MapLayout.module.css'),
  'utf8'
);
const media = css.slice(css.indexOf('@media'));
const desktop = css.slice(0, css.indexOf('@media'));

// NFR-05
it('places each slot it is given, with the map as children', () => {
  const { container } = render(
    <MapLayout
      account='a'
      action='x'
      credits='c'
      dock='d'
      layers='l'
      overlay='o'
      panel='p'
      search='s'
      zoom='z'>
      <canvas />
    </MapLayout>
  );

  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the canvas has no role; the test checks that the map child renders
  expect(container.querySelector('canvas')).toBeTruthy();
});

// jsdom computes no CSS, so this reads the stylesheet.
it('top-aligns the overlay only when asked', () => {
  expect(css).toMatch(
    /\.overlay\[data-at='top'\] \{[^}]*align-items: flex-start/
  );
});

// The overlay box always renders: `MapShell` measures it for the map padding.
it('draws no box for a slot left empty, except the overlay', () => {
  render(<MapLayout search='s' />);

  expect(screen.getAllByTestId(/-slot$/).map(box => box.dataset.slot)).toEqual([
    'search',
    'overlay',
  ]);
});

// NFR-05
it('gives the overlay box to overlayRef, with or without content', () => {
  const ref = createRef<HTMLDivElement>();
  const { rerender } = render(<MapLayout overlayRef={ref} />);

  expect(ref.current).toBe(screen.getByTestId('overlay-slot'));
  rerender(<MapLayout overlay='o' overlayRef={ref} />);
  expect(ref.current).toBe(screen.getByTestId('overlay-slot'));
  expect(ref.current?.textContent).toBe('o');
});

// NFR-05
it('gives the dock box to dockRef, and no other box', () => {
  const ref = vi.fn();

  render(<MapLayout dock='d' dockRef={ref} search='s' />);

  const boxes = ref.mock.calls.map(([box]) => box).filter(Boolean);

  expect(boxes).toEqual([screen.getByTestId('dock-slot')]);
});

// NFR-05
it('sets the room under the overlay to the taller of the token and the dock', () => {
  expect(desktop).toMatch(
    /--dock-space: max\(\s*var\(--layout-dock-height\),\s*var\(--dock-height, var\(--layout-dock-height\)\)\s*\);/
  );
  expect(media).toContain('--dock-space: var(--layout-dock-height);');
  expect(desktop).toMatch(
    /\.overlay \{[^}]*bottom: calc\(var\(--layout-furniture-bottom\) \+ var\(--dock-space\)\)/
  );
});

// NFR-05
it('marks only the overlay with the alignment it is given', () => {
  render(<MapLayout overlayAt='top' search='s' />);

  expect(screen.getByTestId('overlay-slot').dataset.at).toBe('top');
  expect(screen.getByTestId('search-slot').dataset.at).toBeUndefined();
});

// NFR-05
it('hands only the overlay box to a callback overlayRef', () => {
  const ref = vi.fn();

  render(<MapLayout overlayRef={ref} search='s' />);

  const boxes = ref.mock.calls.map(([box]) => box).filter(Boolean);

  expect(boxes).toEqual([screen.getByTestId('overlay-slot')]);
});

// jsdom computes no CSS, so these read the stylesheet.
it('writes no pixel value outside the phone media block', () => {
  expect(desktop).not.toMatch(/\d(?:\.\d+)?px/);
});

it('takes every edge from a layout or size token', () => {
  const edges = [
    ...desktop.matchAll(/(?:top|right|bottom|left|width): ([^;]+);/g),
  ];

  expect(edges.length).toBeGreaterThan(10);
  for (const [, value] of edges) {
    expect(value).toMatch(/^(?:0|auto|100%|calc\(|var\(--(?:layout|size)-)/);
  }
});

// PIN-01, NFR-05
it('puts the action slot 12px left of the account control and hides it on a phone', () => {
  expect(desktop).toMatch(
    /\.action \{[^}]*right: calc\(var\(--size-gutter\) \+ var\(--size-touch\) \+ var\(--space-inset-s\)\)/
  );
  expect(desktop).toMatch(/\.action \{[^}]*top: var\(--layout-account-top\)/);
  expect(media).toMatch(/\.action,\s*\.account,[^{]*\{[^}]*display: none/);
});

it('puts the phone Layers button on the right and lets the dock grow', () => {
  expect(media).toMatch(/\.layers \{[^}]*right: var\(--size-gutter-phone\)/);
  expect(media).not.toMatch(/\.dock \{[^}]*height/);
});

it('positions the phone slots from the phone tokens', () => {
  for (const token of [
    'pill-top',
    'layers-top',
    'sheet-top',
    'overlay-top',
    'sheet-collapsed',
  ]) {
    expect(media).toContain(`var(--layout-phone-${token})`);
  }
  expect(media).toContain('var(--size-gutter-phone)');
});

// NFR-05, NFR-06
it('stops the phone Layers button above the credits line and the overlay at the top of the sheet', () => {
  expect(media).toMatch(
    /\.layers \{[^}]*top: min\(\s*var\(--layout-phone-layers-top\),\s*var\(--above-credits\)\s*\)/
  );
  expect(desktop).toMatch(
    /--above-credits: calc\(\s*var\(--above-sheet\) - var\(--layout-furniture-bottom\) - var\(--size-field-l\)\s*\);/
  );
  expect(media).toMatch(
    /\.overlay \{[^}]*top: min\(\s*var\(--layout-phone-overlay-top\),\s*var\(--above-sheet\)\s*\)/
  );
  expect(desktop).toContain(
    '--above-sheet: calc(100% - var(--layout-phone-sheet-collapsed));'
  );
});

// NFR-05, NFR-06
it('puts the Layers button beside the search bar on a phone on its side', () => {
  const landscape = css.slice(css.indexOf('/* breakpoint: landscape */'));

  expect(landscape).toMatch(
    /\.search \{[^}]*right: calc\(\s*var\(--size-gutter-phone\) \+ var\(--size-field-l\) \+ var\(--space-gap-s\)\s*\)/
  );
  expect(landscape).toMatch(
    /\.layers \{[^}]*top: min\(\s*var\(--layout-phone-pill-top\),/
  );
  expect(landscape).toMatch(
    /\.overlay \{[^}]*top: min\(\s*var\(--layout-phone-layers-top\),/
  );
});
