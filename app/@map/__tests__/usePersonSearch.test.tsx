import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResultRow } from '@ks/app/components/overlays/types';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

const markFilterChange = vi.hoisted(() => vi.fn());

vi.mock('@ks/features/map', () => ({ markFilterChange }));

import {
  usePersonSearch,
  useSearchMessage,
} from '@ks/app/@map/usePersonSearch';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { person } from '@ks/lib/domain/persons/__tests__/person';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

// EXP-04. Data is synthetic.
const JAN = person({ givenNames: 'Jan', id: 'jan', surname: 'Rossouw' });
const ANNA = person({ givenNames: 'Anna', id: 'anna', surname: 'Botha' });
const LAST = toDay('2026-06-01');

const pinOf = (
  id: string,
  personId: string,
  eventType: MapPin['eventType'],
  date: string,
  latitude = -33.9
) =>
  ({
    date1: date,
    eventType,
    id,
    latitude,
    longitude: 18.4,
    personId,
    placeId: `place-${id}`,
    qualifier: 'EXACT',
    span: spanOf(fuzzyDateOf('EXACT', date), {}),
  }) as unknown as MapPin;

const BIRTH = pinOf('birth', 'jan', 'birth', '1850-03-01');
const HOME = pinOf('home', 'jan', 'residence', '1860-01-01');
const FAR = pinOf('far', 'anna', 'birth', '1850-03-01', 10);

const rowOf = (id: string) => ({ id }) as ResultRow;

type Latest = ReturnType<typeof usePersonSearch> &
  ReturnType<typeof useSearchMessage>;

const seen = vi.fn<(value: Latest) => void>();
const latestOf = (): Latest => seen.mock.calls.at(-1)![0];
const filters = vi.fn();
const onClose = vi.fn();
const onOpen = vi.fn();

const Harness = ({
  keeps = () => true,
  pins = [BIRTH, HOME, FAR],
  ready = true,
}: {
  keeps?: (pin: MapPin) => boolean;
  pins?: MapPin[] | undefined;
  ready?: boolean;
}) => {
  const messages = useSearchMessage();
  const result = usePersonSearch({
    filters,
    keeps,
    messages,
    onClose,
    onOpen,
    people: [JAN, ANNA],
    phone: false,
    pins,
    ready,
    years: 5,
  });

  useEffect(() => {
    seen({ ...result, ...messages });
  });

  return <>{result.toast}</>;
};

const pick = (id: string) => {
  let move;

  act(() => {
    move = latestOf().search.onPick(rowOf(id), LAST);
  });

  return move as ReturnType<Latest['search']['onPick']>;
};

beforeEach(() => {
  for (const fn of [filters, markFilterChange, onClose, onOpen, seen]) {
    fn.mockClear();
  }
});

describe('usePersonSearch', () => {
  it('starts with an empty field and a People group', () => {
    render(<Harness />);
    expect(latestOf().search.value).toBe('');
    expect(latestOf().search.empty).toBe('No people or places match');
    expect(latestOf().search.results.map(({ heading }) => heading)).toEqual([
      'People',
    ]);
  });

  it('lists the Persons that match the text', () => {
    render(<Harness />);
    act(() => latestOf().search.onChange('ross'));
    expect(latestOf().search.results[0].rows.map(({ id }) => id)).toEqual([
      'jan',
    ]);
    act(() => latestOf().search.onChange('zzz'));
    expect(latestOf().search.results[0].rows).toEqual([]);
  });

  // EXP-04
  it('disables the field until the data loads', () => {
    const { rerender } = render(<Harness ready={false} />);

    expect(latestOf().search.disabled).toBe(true);
    rerender(<Harness />);
    expect(latestOf().search.disabled).toBe(false);
  });

  it('sets the field to the name and gives the move to the first Pin', () => {
    render(<Harness />);

    const move = pick('jan')!;

    expect(latestOf().search.value).toBe('Jan Rossouw');
    expect(move).toMatchObject({
      day: toDay('1850-03-01'),
      position: [18.4, -33.9],
    });
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('status')).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
    move.onEnd!();
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('birth');
  });

  it('says that a Person has no Pins, and moves nothing', () => {
    render(<Harness pins={[BIRTH]} />);
    expect(pick('anna')).toBeUndefined();
    expect(screen.getByRole('status').textContent).toBe(
      'Anna Botha has no pins yet.'
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says that the map can show no Pin, and moves nothing', () => {
    render(<Harness />);
    expect(pick('anna')).toBeUndefined();
    expect(screen.getByRole('status').textContent).toBe(
      'Anna Botha has no pins on the map.'
    );
  });

  // D7
  it('goes to the first Pin that the filters keep, with no message', () => {
    render(<Harness keeps={({ eventType }) => eventType !== 'birth'} />);

    const move = pick('jan')!;

    expect(move.day).toBe(toDay('1860-01-01'));
    expect(screen.queryByRole('status')).toBeNull();
  });

  describe('when the filters hide each Pin', () => {
    const hidden = () => render(<Harness keeps={() => false} />);

    it('moves with no popup and shows the message with "Clear filters"', () => {
      hidden();

      const move = pick('jan')!;

      expect(move.day).toBe(toDay('1850-03-01'));
      expect(move.onEnd).toBeUndefined();
      expect(screen.getByRole('status').textContent).toContain(
        'Your filters hide the pins of Jan Rossouw.'
      );
      expect(onClose).toHaveBeenCalledOnce();
    });

    // D8
    it('clears every filter, closes the message and opens the popup', () => {
      hidden();
      pick('jan');
      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(markFilterChange).toHaveBeenCalledOnce();
      expect(filters).toHaveBeenCalledExactlyOnceWith(NO_FILTERS);
      expect(onOpen).toHaveBeenCalledExactlyOnceWith('birth');
      expect(screen.queryByRole('status')).toBeNull();
    });
  });

  // D11
  it('keeps a message while the user types, and replaces it on the next pick', () => {
    render(<Harness pins={[BIRTH]} />);
    pick('anna');
    act(() => latestOf().search.onChange('Anna Botha, a'));
    expect(screen.getByRole('status').textContent).toContain('no pins yet');
    pick('jan');
    expect(screen.queryByRole('status')).toBeNull();
  });

  // D12, D19
  it('closes the message when the field is empty', () => {
    render(<Harness pins={[BIRTH]} />);
    pick('anna');
    act(() => latestOf().search.onChange(''));
    expect(latestOf().search.value).toBe('');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('gives each message its own toast', () => {
    render(<Harness pins={[BIRTH]} />);
    pick('anna');

    const first = latestOf().message!.key;

    pick('anna');
    expect(latestOf().message!.key).toBe(first + 1);
  });

  it('sends no request: it reads the Pins that it has', () => {
    const fetcher = vi.fn();

    vi.stubGlobal('fetch', fetcher);
    render(<Harness />);
    pick('jan');
    expect(fetcher).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
