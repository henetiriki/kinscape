/* eslint-disable testing-library/no-node-access -- the tests read the focus, and find a "Give a place" link by the id of its row */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const focusPanel = vi.hoisted(() => vi.fn());
const fetching = vi.hoisted(() => ({ value: false }));

vi.mock('@ks/features/map', async () => ({
  CLOSE_SELECTOR: (await import('@ks/features/map/components/OceanList'))
    .CLOSE_SELECTOR,
  focusPanel,
  giveSelector: (await import('@ks/features/map/components/OceanList'))
    .giveSelector,
  GROUP_SELECTOR: (await import('@ks/features/map/components/OceanList'))
    .GROUP_SELECTOR,
  OCEAN_ID: 'ocean',
  OceanList: (await import('@ks/features/map/components/OceanList')).OceanList,
}));
vi.mock('@ks/features/people', () => ({
  nameOf: ({ givenNames, surname }: { givenNames: string; surname: string }) =>
    `${givenNames} ${surname}`,
}));
vi.mock('@ks/features/pins', () => ({ usePinsFetching: () => fetching.value }));

import type { UnmappedPin } from '@ks/lib/domain/pins/types.ts';

import { useOceanList } from '@ks/app/@map/useOceanList';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { person } from '@ks/lib/domain/persons/__tests__/person';
import {
  personIdOf,
  pinIdOf,
  pinOf,
  unmappedOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';

// PIN-10. Data is synthetic.
type Args = Parameters<typeof useOceanList>[0];

const DAY = toDay('1897-06-01');
const unmapped = (id: string, date: string, owner = 'd1'): UnmappedPin => ({
  ...unmappedOf(pinOf('baptism', 'EXACT', date, { id })),
  personId: personIdOf(owner),
});
// Three rows in order: a1 (1896), a2 (1897, Du Toit), a3 (1897, Joubert).
const PINS = [
  unmapped('a1', '1896-06-01', 'd1'),
  unmapped('a2', '1897-06-01', 'd2'),
  unmapped('a3', '1897-06-01', 'd1'),
];
const PEOPLE = [
  person({ givenNames: 'Anna', id: personIdOf('d1'), surname: 'Joubert' }),
  person({ givenNames: 'Piet', id: personIdOf('d2'), surname: 'Du Toit' }),
];

const close = vi.fn();
const give = vi.fn();
const onPerson = vi.fn();
const openPin = vi.fn();

const Harness = (over: { form?: 'floating' | 'inline' } & Partial<Args>) => {
  const { form = 'floating', ...rest } = over;
  const ocean = useOceanList({
    close,
    formOpen: false,
    give,
    keeps: () => true,
    loading: false,
    onPerson,
    open: true,
    openPin,
    people: PEOPLE,
    phone: false,
    saves: 0,
    unmapped: PINS,
    years: 5,
    ...rest,
  });

  return (
    <>
      <button aria-label='No known place · 3 Pins' type='button' />
      <button onClick={() => ocean.onOpenPin('ocean')} type='button'>
        Group
      </button>
      <p data-testid='pin'>
        {ocean.pin ? `${ocean.pin.open.id} ${ocean.pin.ownEscape}` : 'no list'}
      </p>
      {ocean.pin?.popup(form, DAY, { x: 10, y: 20 })}
    </>
  );
};

const give1 = (id: string) =>
  document.querySelector<HTMLElement>(
    `[data-give="${pinIdOf(id)}"]`
  ) as HTMLElement;

// Presses "Give a place" of a row, and gives back the `rerender` of the Harness with the form open.
const openFormFrom = (id: string) => {
  const { rerender } = render(<Harness />);

  fireEvent.click(give1(id));
  rerender(<Harness formOpen />);

  return rerender;
};

beforeEach(() => {
  vi.clearAllMocks();
  fetching.value = false;
});

describe('the list', () => {
  // NFR-05
  it('calls `fold` after `close` when the inline X closes the list', () => {
    const calls: string[] = [];
    const fold = vi.fn(() => calls.push('fold'));

    close.mockImplementation(() => calls.push('close'));

    const Inline = () => {
      const ocean = useOceanList({
        close,
        formOpen: false,
        give,
        keeps: () => true,
        loading: false,
        onPerson,
        open: true,
        openPin,
        people: PEOPLE,
        phone: true,
        saves: 0,
        unmapped: PINS,
        years: 5,
      });

      return ocean.pin?.popup('inline', DAY, undefined, fold);
    };

    render(<Inline />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(calls).toEqual(['close', 'fold']);
  });

  it('is the open Pin "ocean" that closes itself on Esc, and is none while closed', () => {
    const { rerender } = render(<Harness />);

    expect(screen.getByTestId('pin').textContent).toBe('ocean true');
    rerender(<Harness open={false} />);
    expect(screen.getByTestId('pin').textContent).toBe('no list');
  });

  // EXP-05
  it('lists the rows by date, then by name, with the names of the Persons', () => {
    render(<Harness />);

    const items = screen.getAllByRole('listitem').map(item => item.textContent);

    expect(items[0]).toContain('Anna Joubert');
    expect(items[1]).toContain('Piet Du Toit');
    expect(items[2]).toContain('Anna Joubert');
  });

  // PIN-10
  it('shows a loading bar while the Persons load, and no name after a failed load', () => {
    const { rerender } = render(<Harness loading people={[]} />);

    expect(screen.queryByText('Anna Joubert')).toBeNull();
    expect(
      screen.getAllByRole('button', { name: /Give a place/ })
    ).toHaveLength(3);
    rerender(<Harness people={[]} />);
    expect(screen.queryByText('Anna Joubert')).toBeNull();
  });

  // EXP-05
  it('opens the Person panel from a name', () => {
    render(<Harness />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Piet Du Toit' })[0]);
    expect(onPerson).toHaveBeenCalledExactlyOnceWith(
      personIdOf('d2'),
      'Piet Du Toit'
    );
  });

  // PIN-02
  it('gives a place from the row, and locks the links while a form is open', () => {
    const { rerender } = render(<Harness />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Give a place, Baptism, on 1 June 1896',
      })
    );
    expect(give).toHaveBeenCalledExactlyOnceWith(pinIdOf('a1'));
    rerender(<Harness formOpen />);
    expect(screen.queryByRole('button', { name: /Give a place/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Anna Joubert' })).toBeNull();
  });

  // NFR-05
  it('has no "Give a place" on a phone', () => {
    render(<Harness form='inline' phone />);
    expect(screen.queryByText('Give a place')).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  // PIN-10
  it('closes when no row is left, and keeps open while one shows', () => {
    const { rerender } = render(<Harness />);

    expect(close).not.toHaveBeenCalled();
    rerender(<Harness unmapped={[]} />);
    expect(close).toHaveBeenCalled();
  });

  // PIN-10
  it('closes when the Pins have not loaded', () => {
    render(<Harness unmapped={undefined} />);
    expect(close).toHaveBeenCalled();
  });

  // EXP-03
  it('leaves out the Pins that the filters hide', () => {
    render(<Harness keeps={({ id }) => id !== pinIdOf('a1')} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('draws the list inline as the sheet on a phone, with no place', () => {
    render(<Harness form='inline' />);
    screen.getByRole('group', { name: 'Pins with no known place' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the focus', () => {
  // D10
  it('goes to Close when a press on the group opens the list, and not when a move end does', () => {
    const { rerender } = render(<Harness open={false} />);

    fireEvent.click(screen.getByRole('button', { name: 'Group' }));
    expect(openPin).toHaveBeenCalledWith('ocean');
    rerender(<Harness />);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close' })
    );
    rerender(<Harness open={false} />);
    (document.activeElement as HTMLElement).blur();
    // A move end calls openPin itself, so the press flag stays down.
    rerender(<Harness />);
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves the focus when a press on the group finds the list open', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Group' }));
    expect(openPin).toHaveBeenCalledWith('ocean');
    expect(document.activeElement).toBe(document.body);
  });

  // D10
  it('goes to the group after Close and after Esc', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'No known place · 3 Pins' })
    );
  });

  // D10
  it('goes back to "Give a place" of the same row after Cancel, once the Pins stop loading', () => {
    const rerender = openFormFrom('a2');

    fetching.value = true;
    rerender(<Harness />);
    expect(document.activeElement).toBe(document.body);
    fetching.value = false;
    rerender(<Harness />);
    expect(document.activeElement).toBe(give1('a2'));
  });

  it('moves no focus after Cancel when the row is gone', () => {
    const rerender = openFormFrom('a2');

    rerender(<Harness unmapped={[PINS[0], PINS[2]]} />);
    expect(document.activeElement).toBe(document.body);
  });

  // D14
  it('goes to the first later row that stays after Save, and skips a row that leaves', () => {
    const rerender = openFormFrom('a1');

    // a1 left with the save, and a2 left when the Pins loaded again.
    rerender(<Harness saves={1} unmapped={[PINS[2]]} />);
    expect(document.activeElement).toBe(give1('a3'));
  });

  // D10
  it('goes to Close after Save when no later row stays', () => {
    const rerender = openFormFrom('a3');

    rerender(<Harness saves={1} unmapped={[PINS[0]]} />);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close' })
    );
  });

  // D11
  it('goes to the left panel after a Save that leaves no row', () => {
    const rerender = openFormFrom('a3');

    rerender(<Harness saves={1} unmapped={[]} />);
    expect(focusPanel).toHaveBeenCalledOnce();
  });

  // D11: the row leaves at once, and the Pins then load again.
  it('keeps the list while the Pins load after the last Save, then goes to the left panel', () => {
    const rerender = openFormFrom('a3');

    fetching.value = true;
    rerender(<Harness saves={1} unmapped={[]} />);
    expect(close).not.toHaveBeenCalled();
    fetching.value = false;
    rerender(<Harness saves={1} unmapped={[]} />);
    expect(focusPanel).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalled();
  });

  // D11
  it('keeps the list while the form is open, though no row is left', () => {
    const { rerender } = render(<Harness />);

    fireEvent.click(give1('a3'));
    rerender(<Harness formOpen unmapped={[]} />);
    expect(close).not.toHaveBeenCalled();
    rerender(<Harness saves={1} unmapped={[]} />);
    expect(focusPanel).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalled();
  });

  // D14: the Save ends after Cancel.
  it('goes to the next row when the row of a cancelled form leaves later', () => {
    const rerender = openFormFrom('a2');

    rerender(<Harness />);
    expect(document.activeElement).toBe(give1('a2'));
    // Another row leaves first: the focus stays.
    rerender(<Harness unmapped={[PINS[1], PINS[2]]} />);
    expect(document.activeElement).toBe(give1('a2'));
    rerender(<Harness saves={1} unmapped={[PINS[2]]} />);
    expect(document.activeElement).toBe(give1('a3'));
  });

  it('leaves a focus that moved when the row of a cancelled form leaves later', () => {
    const { rerender } = render(<Harness />);
    const group = screen.getByRole('button', { name: 'Group' });

    fireEvent.click(give1('a2'));
    rerender(<Harness formOpen />);
    rerender(<Harness />);
    group.focus();
    rerender(<Harness saves={1} unmapped={[PINS[0], PINS[2]]} />);
    expect(document.activeElement).toBe(group);
  });
});
/* eslint-enable testing-library/no-node-access */
