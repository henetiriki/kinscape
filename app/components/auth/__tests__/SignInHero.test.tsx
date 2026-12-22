import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { HERO_VARS, SignInHero } from '@ks/app/components/auth/SignInHero';
import { breakpointQuery, map } from '@ks/design/tokens.generated.ts';

const css = readFileSync(
  join(import.meta.dirname, '../SignInHero.module.css'),
  'utf8'
);
const media = css.slice(css.indexOf('@media'));

// NFR-06
it('hides both drawings from assistive tech', () => {
  const { container } = render(<SignInHero />);
  const art = [...container.querySelectorAll('svg')];

  expect(art.map(svg => svg.dataset.art)).toEqual(['wide', 'phone']);
  for (const svg of art) expect(svg.getAttribute('aria-hidden')).toBe('true');
});

it('keeps the headline, tagline and caption as text', () => {
  const { container } = render(<SignInHero />);

  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    "Borders move.Places don't."
  );
  screen.getByText(
    'South Africa as it was on any date from 1652 to today, with your family where they were.'
  );
  screen.getByText('Map date 1901-01-01 · borders as recorded');
  screen.getByText('approximate');
  expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(
    2
  );
});

it('draws the approximate line dashed and the recorded line solid', () => {
  expect(css).toMatch(/\.dash \{\s*border-top-style: dashed/);
  expect(css).toMatch(/\.key \{\s*--key-width: 24px; \/\* local: shape \*\//);
  expect(css).toMatch(/border-top: var\(--hero-border-width\) solid/);
});

// NFR-03
it('refers to nothing outside the page', () => {
  const { container } = render(<SignInHero />);
  const refs = [...container.querySelectorAll('*')].flatMap(element =>
    [...element.attributes]
      .filter(({ name }) => ['href', 'src', 'xlink:href'].includes(name))
      .map(({ value }) => value)
  );
  const urls = [...container.innerHTML.matchAll(/url\(([^)]*)\)/g)].map(
    ([, value]) => value
  );

  expect(container.querySelector('img, image, use, script')).toBeNull();
  expect(refs).toEqual([]);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) expect(url).toMatch(/^#/);
  expect(css).not.toMatch(/url\(|@import/);
});

it('gives each hero its own filter and clip ids', () => {
  const { container } = render(
    <>
      <SignInHero />
      <SignInHero />
    </>
  );
  const ids = [...container.querySelectorAll('[id]')].map(el => el.id);

  expect(ids).toHaveLength(6);
  expect(new Set(ids).size).toBe(6);
});

// NFR-06
it('points each clip and filter reference at an id in the same drawing', () => {
  const { container } = render(<SignInHero />);
  const wide = container.querySelector('svg[data-art="wide"]') as SVGElement;
  const target = (element: Element, name: string) => {
    const value = element.getAttribute(name) ?? '';
    const id = /^url\(#(.+)\)$/.exec(value)?.[1] ?? '';

    return wide.querySelector(`[id="${id}"]`);
  };
  const clip = target(
    wide.querySelector('g[clip-path]') as Element,
    'clip-path'
  );
  const shade = target(wide.querySelector('rect[filter]') as Element, 'filter');
  const halo = target(
    wide.querySelector('circle[filter]') as Element,
    'filter'
  );

  expect(clip?.tagName).toBe('clipPath');
  expect(shade?.tagName).toBe('filter');
  expect(halo?.tagName).toBe('filter');
  expect(halo).not.toBe(shade);
});

// NFR-06
it('gives each drawing and caption key both of its class names', () => {
  const { container } = render(<SignInHero />);
  const art = [...container.querySelectorAll('svg')];
  const keys = [...container.querySelectorAll('span[aria-hidden="true"]')];

  // A class list that lost a name would leave one entry or none.
  expect(art.map(svg => svg.classList.length)).toEqual([2, 2]);
  expect(keys.map(key => key.classList.length)).toEqual([1, 2]);
});

// NFR-06
it('draws the rivers and borders of each drawing, each as a filled path', () => {
  const { container } = render(<SignInHero />);
  const count = (art: string) =>
    [...container.querySelectorAll(`svg[data-art="${art}"] path`)].map(path =>
      path.getAttribute('d')
    );
  const wide = count('wide');
  const phone = count('phone');

  // Wide: clip, land, 5 rivers, 5 borders, the dashed border. Phone: land, 3 rivers, 4 borders.
  expect(wide).toHaveLength(13);
  expect(phone).toHaveLength(8);
  // An emptied path string draws nothing.
  for (const d of [...wide, ...phone]) expect(d).toMatch(/^M\d/);
});

// NFR-05
it('shows the phone crop and no text on a phone', () => {
  expect(media.slice(0, media.indexOf('{'))).toBe(
    `@media ${breakpointQuery.phone} /* breakpoint: phone */ `
  );
  expect(media).toMatch(/\.wide,\s*\.copy,\s*\.caption \{\s*display: none/);
  expect(media).toMatch(/\.phone \{\s*display: block/);
});

// NFR-05
it('fits the whole coastline in the phone hero, with the sea under it', () => {
  const { container } = render(<SignInHero />);
  const art = container.querySelector('svg[data-art="phone"]')!;

  // `meet` keeps the whole viewBox; `YMin` leaves the spare height below the land.
  expect(art.getAttribute('preserveAspectRatio')).toBe('xMidYMin meet');
  expect(art.getAttribute('viewBox')).toBe('126 0 1044 890');
});

// NFR-05
it('draws a pin that stays visible on the small phone drawing', () => {
  const { container } = render(<SignInHero />);
  const pin = container.querySelector('svg[data-art="phone"] rect')!;

  expect(pin.getAttribute('width')).toBe('32');
  expect(pin.getAttribute('height')).toBe('32');
});

// NFR-05
it('fills the phone hero slot with the drawing', () => {
  expect(media).toMatch(
    /\.hero \{\s*inset: 0;\s*position: absolute;|\.hero \{\s*position: absolute;\s*inset: 0;/
  );
});

// NFR-05
it('reads its colours from the map tokens', () => {
  const vars = HERO_VARS as Record<string, unknown>;

  expect(vars['--hero-land']).toBe(map.land);
  expect(vars['--hero-river']).toBe(map.river.colour);
  expect(vars['--hero-border']).toBe(map.border.colour);
  expect(vars['--hero-pin']).toBe(map.pin.colour);
});
