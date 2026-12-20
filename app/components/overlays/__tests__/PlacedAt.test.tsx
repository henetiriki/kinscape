import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PlacedAt } from '@ks/app/components/overlays/PlacedAt';

// PIN-02, MAP-05
it('sets the point and the gap token of its popup, and draws the child', () => {
  render(
    <PlacedAt gap='pin-popup-gap' x={120} y={80}>
      <p>Popup</p>
    </PlacedAt>
  );
  const placed = screen.getByTestId('placed-at');

  expect(placed.style.getPropertyValue('--x')).toBe('120px');
  expect(placed.style.getPropertyValue('--y')).toBe('80px');
  expect(placed.style.getPropertyValue('--gap')).toBe(
    'var(--layout-pin-popup-gap)'
  );
  expect(placed.textContent).toBe('Popup');
});

// PIN-10
it('puts the box on the right of the point with `side`', () => {
  render(
    <PlacedAt gap='pin-popup-gap' side='right' x={120} y={80}>
      <p>List</p>
    </PlacedAt>
  );
  expect(screen.getByTestId('placed-at').dataset.side).toBe('right');
  expect(screen.getByTestId('placed-at').dataset.fit).toBeUndefined();
  expect(screen.queryByTestId('pointer')).toBeNull();
});

// PIN-10
it('fits the box in a column with its own pointer at the point', () => {
  render(
    <PlacedAt fit gap='pin-popup-gap' side='right' x={120} y={80}>
      <p>List</p>
    </PlacedAt>
  );

  const placed = screen.getByTestId('placed-at');

  expect(placed.dataset.fit).toBe('');
  screen.getByTestId('pointer');
  expect(placed.textContent).toBe('List');
});

// PIN-10
it('starts past the element at the point that `clear` names', () => {
  const group = document.createElement('button');

  group.id = 'group';
  Object.defineProperty(group, 'offsetWidth', { value: 150 });
  document.body.append(group);
  render(
    <PlacedAt clear='#group' gap='popup-gap' side='right' x={0} y={0}>
      <p>List</p>
    </PlacedAt>
  );
  expect(
    screen.getByTestId('placed-at').style.getPropertyValue('--clear')
  ).toBe('75px');
  group.remove();
});

// PIN-10
it('keeps to the point when `clear` finds no element', () => {
  render(
    <PlacedAt clear='#group' gap='popup-gap' side='right' x={0} y={0}>
      <p>List</p>
    </PlacedAt>
  );
  expect(
    screen.getByTestId('placed-at').style.getPropertyValue('--clear')
  ).toBe('0px');
});

it('takes the other gap token for the Jurisdiction popup', () => {
  render(
    <PlacedAt gap='popup-gap' x={0} y={0}>
      <p>Popup</p>
    </PlacedAt>
  );
  const placed = screen.getByTestId('placed-at');

  expect(placed.style.getPropertyValue('--gap')).toBe(
    'var(--layout-popup-gap)'
  );
});
