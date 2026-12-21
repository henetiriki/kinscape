import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { onlyButton } from '@ks/__tests__/row-button';
import { PickerRow } from '@ks/app/components/actions/PickerRow';

const read = (file: string) =>
  readFileSync(join(process.cwd(), 'app/components/actions', file), 'utf8');
const rowCss = read('PickerRow.module.css');
// The shared rules of a picker row live in `.pick`, which `.row` takes with `composes`.
const css = read('pickRow.module.css');
// The height, inset and anchor of the row live in `.frame`, which `.pick` composes.
const frameCss = read('row.module.css');

const row = (props: Partial<Parameters<typeof PickerRow>[0]> = {}) =>
  render(
    <PickerRow
      born='1832'
      bornReading='In 1832'
      died='1899'
      diedReading='In 1899'
      givenNames='Hendrik Willem'
      surname='Botha'
      {...props}
    />
  );

// PPL-02
describe('a picker row', () => {
  it('is one button with the name, the line and the words for the dates', () => {
    row();
    expect(onlyButton().textContent).toBe(
      'Botha, Hendrik WillemBorn in 1832, died in 18991832 – 1899'
    );
    expect(screen.getByText('1832 – 1899').getAttribute('aria-hidden')).toBe(
      'true'
    );
    expect(screen.queryByText(/née|Matches/)).toBeNull();
  });

  it('shows "née" alone, the matched spelling alone, or both', () => {
    const { unmount: unmountFirst } = row({ maidenName: 'Fourie' });

    expect(screen.getByText('née Fourie')).toBeInstanceOf(HTMLSpanElement);
    unmountFirst();

    const { unmount: unmountSecond } = row({ matchedVariant: 'Bota' });

    expect(screen.getByText('Matches the spelling “Bota”')).toBeInstanceOf(
      HTMLSpanElement
    );
    unmountSecond();
    row({ maidenName: 'Fourie', matchedVariant: 'Bota' });
    expect(screen.getByText(/^née Fourie/).textContent).toBe(
      'née Fourie · Matches the spelling “Bota”'
    );
  });

  it('shows the line for a Person with no dates', () => {
    row({ born: '', bornReading: '', died: '', diedReading: '' });
    expect(screen.getByText('? –')).toBeInstanceOf(HTMLSpanElement);
    expect(screen.getByText('Born unknown').className).toMatch(/hidden/);
  });

  it('passes a click and a state to the button', () => {
    let clicked = 0;

    row({ onClick: () => (clicked += 1), state: 'active' });
    fireEvent.click(screen.getByRole('button'));
    expect(clicked).toBe(1);
    expect(screen.getByRole('button').dataset.state).toBe('active');
  });

  // EXP-04
  it('sizes the Dates column to its text on a phone, and keeps the desktop column (D6)', () => {
    const desktop = /\.row \{[^}]*\}/.exec(rowCss)![0];
    const phone =
      /@media[^{]*\/\* breakpoint: phone \*\/\s*\{\s*\.row \{[^}]*\}/.exec(
        rowCss
      )![0];

    expect(desktop).toContain(
      'grid-template-columns: minmax(0, 1fr) var(--size-people-dates)'
    );
    expect(phone).toContain('grid-template-columns: minmax(0, 1fr) auto');
  });

  it('has the hover, pressed and focus states of the Person row', () => {
    expect(css).toContain(
      "composes: frame from '@ks/app/components/actions/row.module.css'"
    );
    expect(frameCss).toContain('min-height: var(--size-row-l)');
    expect(css).toMatch(/hover[\s\S]*?background: var\(--surface-2\)/);
    expect(css).toMatch(/active[\s\S]*?background: var\(--segment\)/);
    expect(css).toContain(
      "composes: ring from '@ks/app/components/foundation/focus.module.css'"
    );
    expect(/\.frame \{[^}]*\}/.exec(frameCss)![0]).toContain(
      'position: relative'
    );
    expect(rowCss).toContain(
      "composes: pick from '@ks/app/components/actions/pickRow.module.css'"
    );
  });
});
