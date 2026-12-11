import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { PlaceRow } from '@ks/app/components/overlays/PlaceRow';

const css = readFileSync(
  join(process.cwd(), 'app/components/overlays/PlaceRow.module.css'),
  'utf8'
);

// EXP-04
describe('a place row', () => {
  it('is one button with the name and the second line', () => {
    render(<PlaceRow line='Farm · Cape Colony' name='Rossfontein' />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
    expect(screen.getByRole('button').textContent).toBe(
      'RossfonteinFarm · Cape Colony'
    );
    expect(screen.queryByText(/also/)).toBeNull();
  });

  it('shows "also {name}" in --ink-3 after the name', () => {
    render(
      <PlaceRow
        also='Port Elizabeth'
        line='Town or city · Cape Colony'
        name='Gqeberha'
      />
    );
    expect(screen.getByRole('button').textContent).toBe(
      'Gqeberhaalso Port ElizabethTown or city · Cape Colony'
    );
    expect(
      screen.getByText('also Port Elizabeth').parentElement!.className
    ).toMatch(/also/);
    expect(/\.also \{[^}]*\}/.exec(css)![0]).toContain('color: var(--ink-3)');
  });

  it('passes a click and a state to the button', () => {
    const onClick = vi.fn();

    render(
      <PlaceRow line='Hill' name='Rosskop' onClick={onClick} state='hover' />
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('button').dataset.state).toBe('hover');
  });

  it('takes the shared rules of a picker row', () => {
    expect(css).toContain(
      "composes: pick from '@ks/app/components/actions/pickRow.module.css'"
    );
  });
});
