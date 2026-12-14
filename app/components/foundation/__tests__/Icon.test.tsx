import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import type { IconName, IconSize } from '@ks/app/components/foundation/types';

import { FilledIcon, Icon, PATHS } from '@ks/app/components/foundation/Icon';

const NAMES = Object.keys(PATHS) as IconName[];

const svgOf = () => screen.getByRole('img', { hidden: true });

// NFR-06
it.each(['s', 'm', 'l'] as IconSize[])('names the %s step', size => {
  render(<Icon name='search' size={size} />);

  const svg = svgOf();

  expect(svg.getAttribute('data-size')).toBe(size);
  expect(svg.getAttribute('width')).toBeNull();
  expect(svg.getAttribute('height')).toBeNull();
});

it('defaults to the m step', () => {
  render(<Icon name='search' />);

  expect(svgOf().getAttribute('data-size')).toBe('m');
});

it.each(NAMES)('%s is decorative and draws in currentColor', name => {
  render(<Icon name={name} />);

  const svg = svgOf();

  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.getAttribute('stroke')).toBe('currentColor');
  // eslint-disable-next-line testing-library/no-node-access -- the test checks that the svg holds a shape; no query reaches it
  expect(svg.querySelector('path, circle')).toBeTruthy();
});

it.each(NAMES)('%s draws at stroke 2', name => {
  render(<Icon name={name} />);

  expect(svgOf().getAttribute('stroke-width')).toBe('2');
});

it('draws a decorative icon in both forms', () => {
  render(
    <>
      <Icon name='success' />
      <Icon name='info' />
      <FilledIcon name='info' />
    </>
  );

  const [success, info, filled] = screen.getAllByRole('img', { hidden: true });

  expect(success.getAttribute('data-icon')).toBe('success');
  expect(info.getAttribute('data-icon')).toBe('info');
  expect(filled.getAttribute('data-size')).toBe('m');
  expect(filled.getAttribute('aria-hidden')).toBe('true');
});

it('draws layers with butt caps', () => {
  render(<Icon name='layers' />);

  const svg = svgOf();
  // eslint-disable-next-line testing-library/no-node-access -- the test checks the paths of an aria-hidden svg; no query reaches them
  const paths = svg.querySelectorAll('path');

  expect(paths).toHaveLength(2);
  paths.forEach(path =>
    expect(path.getAttribute('stroke-linecap')).toBe('butt')
  );
});

it('fills play with no stroke', () => {
  render(<Icon name='play' />);

  const svg = svgOf();
  // eslint-disable-next-line testing-library/no-node-access -- the test checks the path of an aria-hidden svg; no query reaches it
  const path = svg.querySelector('path')!;

  expect(path.getAttribute('fill')).toBe('currentColor');
  expect(path.getAttribute('stroke')).toBe('none');
});

const MARK_PATHS = {
  error: 'M12 6.5v6.5M12 16.5v.01',
  info: 'M12 11v6M12 7.5v.01',
  success: 'M7.5 12.5l3 3 6-6.5',
  warning: 'M12 6.5v6.5M12 16.5v.01',
} as const;

it.each(Object.entries(MARK_PATHS))(
  'draws the %s mark in white on the disc',
  (name, d) => {
    render(<FilledIcon name={name as keyof typeof MARK_PATHS} />);

    // eslint-disable-next-line testing-library/no-node-access -- the test checks the mark of an aria-hidden svg; no query reaches it
    const mark = svgOf().querySelector('path')!;

    expect(mark.getAttribute('d')).toBe(d);
    expect(mark.style.color).toBe('var(--white)');
  }
);
