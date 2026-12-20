import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ResultRow } from '@ks/app/components/overlays/types';
import type { SearchMap } from '@ks/features/map';
import type { MapPin, UnmappedPin } from '@ks/lib/domain/pins/types.ts';
import type { NamedPlace } from '@ks/lib/domain/places/types.ts';

const markFilterChange = vi.hoisted(() => vi.fn());

vi.mock('@ks/features/map', () => ({ markFilterChange, OCEAN_ID: 'ocean' }));

import {
  usePersonSearch,
  useSearchMessage,
} from '@ks/app/@map/usePersonSearch';
import { OCEAN_ID } from '@ks/features/map/layers/pins';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { OCEAN_POINT, OCEAN_ZOOM } from '@ks/lib/domain/map/view.mts';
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

const rowOf = (id: string, kind = 'person') => ({ id, kind }) as ResultRow;

const setMapDay = vi.fn();
const MAP: SearchMap = {
  lastDay: LAST,
  mapDay: LAST,
  polity: () => undefined,
  setMapDay,
};

const PLACE = {
  id: 'place-rf',
  latitude: -33.9,
  longitude: 18.4,
  names: [{ name: 'Rietfontein' }],
  precision: 'farm',
  version: 1,
} as unknown as NamedPlace;
const OUTSIDE_PLACE = {
  ...PLACE,
  id: 'place-out',
  latitude: 10,
} as unknown as NamedPlace;
const PLACES = [PLACE, OUTSIDE_PLACE];
// Pins at `PLACE`: "place-rf" is the `placeId` of `pinAt`.
const pinAt = (id: string, date: string, placeId = PLACE.id): MapPin => ({
  ...pinOf(id, 'jan', 'birth', date),
  placeId: placeId as MapPin['placeId'],
});

type Latest = ReturnType<typeof usePersonSearch> &
  ReturnType<typeof useSearchMessage>;

const seen = vi.fn<(value: Latest) => void>();
const latestOf = (): Latest => seen.mock.calls.at(-1)![0];
const filters = vi.fn();
const onClose = vi.fn();
const onOpen = vi.fn();
const onPerson = vi.fn();

const Harness = ({
  keeps = () => true,
  phone = false,
  pins = [BIRTH, HOME, FAR],
  places = PLACES,
  ready = true,
  unmapped,
}: {
  keeps?: (pin: UnmappedPin) => boolean;
  phone?: boolean;
  pins?: MapPin[] | undefined;
  places?: NamedPlace[];
  ready?: boolean;
  unmapped?: UnmappedPin[];
}) => {
  const messages = useSearchMessage();
  const result = usePersonSearch({
    filters,
    keeps,
    messages,
    onClose,
    onOpen,
    onPerson,
    people: [JAN, ANNA],
    phone,
    pins,
    places,
    ready,
    unmapped,
    years: 5,
  });

  useEffect(() => {
    seen({ ...result, ...messages });
  });

  return <>{result.toast}</>;
};

// The whole `SearchPick` of a pick, so a test can read `message` as well as `move`.
const pickResult = (id: string, map: SearchMap = MAP, kind = 'person') => {
  let result;

  act(() => {
    result = latestOf().search.onPick(rowOf(id, kind), map);
  });

  return result as unknown as ReturnType<Latest['search']['onPick']>;
};

const pick = (id: string, map: SearchMap = MAP, kind = 'person') =>
  pickResult(id, map, kind).move;

const pickPlace = (map: SearchMap = MAP, id: string = PLACE.id) =>
  pick(id, map, 'place');
const groups = (map: SearchMap = MAP) => latestOf().search.results(map);

beforeEach(() => {
  for (const fn of [
    filters,
    markFilterChange,
    onClose,
    onOpen,
    onPerson,
    seen,
    setMapDay,
  ]) {
    fn.mockClear();
  }
});

describe('usePersonSearch', () => {
  it('starts with an empty field and a People group', () => {
    render(<Harness />);
    expect(latestOf().search.value).toBe('');
    expect(latestOf().search.empty).toBe('No people or places match');
    expect(groups().map(({ heading }) => heading)).toEqual([
      'People',
      'Places',
    ]);
  });

  it('lists the Persons that match the text', () => {
    render(<Harness />);
    act(() => latestOf().search.onChange('ross'));
    expect(groups()[0].rows.map(({ id }) => id)).toEqual(['jan']);
    act(() => latestOf().search.onChange('zzz'));
    expect(groups()[0].rows).toEqual([]);
  });

  // EXP-04
  it('lists the Places that match the text, under the People, with the Polity', () => {
    render(<Harness />);
    act(() => latestOf().search.onChange('riet'));

    const [, places] = groups({ ...MAP, polity: () => 'Cape Colony' });

    expect(places.rows.map(({ id }) => id)).toEqual(['place-out', 'place-rf']);
    expect(places.rows[0]).toMatchObject({
      props: { line: 'Farm · Cape Colony', name: 'Rietfontein' },
    });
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

  // EXP-05 (M3.4.10 D3)
  describe('on a phone', () => {
    it.each([
      ['a Person with Pins', 'jan', [BIRTH, HOME, FAR]],
      ['a Person with no Pins', 'anna', [BIRTH]],
      ['a Person with Pins off the map', 'anna', [BIRTH, HOME, FAR]],
    ])('opens the sheet for %s, and moves nothing', (_, id, pins) => {
      render(<Harness phone pins={pins} />);

      const result = pickResult(id);

      expect(result).toEqual({ message: false, move: undefined });
      expect(onPerson).toHaveBeenCalledExactlyOnceWith(
        id,
        latestOf().search.value
      );
      expect(onClose).not.toHaveBeenCalled();
      expect(onOpen).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('sets the field to the name', () => {
      render(<Harness phone />);
      pick('jan');
      expect(latestOf().search.value).toBe('Jan Rossouw');
    });

    it('shows no filters toast for a Person whose Pins the filters hide', () => {
      render(<Harness keeps={() => false} phone />);
      expect(pickResult('jan').message).toBe(false);
      expect(screen.queryByRole('status')).toBeNull();
      expect(onPerson).toHaveBeenCalledOnce();
    });

    it('closes a message that an earlier pick left', () => {
      render(<Harness phone pins={[]} />);
      pickPlace();
      expect(screen.getByRole('status')).toBeVisible();
      pick('jan');
      expect(screen.queryByRole('status')).toBeNull();
    });
  });

  // EXP-05
  describe('on a desktop', () => {
    it('opens the panel of the Person with their name', () => {
      render(<Harness />);
      pick('jan');
      expect(onPerson).toHaveBeenCalledExactlyOnceWith('jan', 'Jan Rossouw');
    });

    it('shows no toast for a Person with no Pins', () => {
      render(<Harness pins={[BIRTH]} />);
      expect(pickResult('anna').message).toBe(false);
      expect(screen.queryByRole('status')).toBeNull();
      expect(onPerson).toHaveBeenCalledExactlyOnceWith('anna', 'Anna Botha');
    });

    it('shows no toast for a Person with Pins off the map', () => {
      render(<Harness />);
      expect(pickResult('anna').message).toBe(false);
      expect(screen.queryByRole('status')).toBeNull();
      expect(onPerson).toHaveBeenCalledOnce();
    });

    it('keeps the filters toast and opens the panel', () => {
      render(<Harness keeps={() => false} />);
      expect(pickResult('jan').message).toBe(true);
      expect(screen.getByRole('status').textContent).toContain(
        'Your filters hide the pins of Jan Rossouw.'
      );
      expect(onPerson).toHaveBeenCalledOnce();
    });

    it('opens no panel for a Place pick', () => {
      render(<Harness pins={[]} />);
      pickPlace();
      expect(onPerson).not.toHaveBeenCalled();
    });
  });

  // EXP-04, D5
  it('tells the shell whether a pick shows a message', () => {
    const { rerender } = render(<Harness phone pins={[]} />);

    expect(pickResult(PLACE.id, MAP, 'place').message).toBe(true);
    rerender(<Harness phone pins={[BIRTH]} />);
    expect(pickResult('jan').message).toBe(false);
    rerender(<Harness keeps={() => false} />);
    expect(pickResult('jan')).toMatchObject({ message: true, move: {} });
  });

  // PIN-10, EXP-04
  describe('a Person with only Unmapped pins', () => {
    const LATER = {
      date1: '1900-01-01',
      eventType: 'death',
      id: 'u2',
      personId: 'anna',
      qualifier: 'EXACT',
      span: spanOf(fuzzyDateOf('EXACT', '1900-01-01'), {}),
    } as unknown as UnmappedPin;
    const HOME_UNMAPPED = {
      date1: '1840',
      date2: '1855',
      eventType: 'residence',
      id: 'u1',
      personId: 'anna',
      qualifier: 'FROM',
      span: spanOf(fuzzyDateOf('FROM', '1840', '1855'), {}),
    } as unknown as UnmappedPin;
    const UNMAPPED = [LATER, HOME_UNMAPPED];

    // PIN-10
    it('goes to the ocean group at zoom 6 on the day of the first pin, and opens the list when the move ends', () => {
      render(<Harness pins={[BIRTH]} unmapped={UNMAPPED} />);

      const move = pick('anna')!;

      expect(move).toEqual({
        day: HOME_UNMAPPED.span.validFrom,
        onEnd: expect.any(Function),
        position: OCEAN_POINT,
        zoom: OCEAN_ZOOM,
      });
      move.onEnd!();
      expect(onOpen).toHaveBeenCalledExactlyOnceWith(OCEAN_ID);
      expect(onPerson).toHaveBeenCalledExactlyOnceWith('anna', 'Anna Botha');
    });

    it('moves nothing on a phone', () => {
      render(<Harness phone pins={[BIRTH]} unmapped={UNMAPPED} />);

      expect(pickResult('anna')).toEqual({ message: false, move: undefined });
    });

    it('shows the filters message with no Pin when the filters hide each pin, and "Clear filters" opens no popup', () => {
      render(
        <Harness keeps={() => false} pins={[BIRTH]} unmapped={UNMAPPED} />
      );

      expect(pick('anna')).toMatchObject({ position: OCEAN_POINT });
      expect(screen.getByRole('status').textContent).toContain(
        'Your filters hide the pins of Anna Botha.'
      );
      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(filters).toHaveBeenCalledExactlyOnceWith(NO_FILTERS);
      expect(onOpen).not.toHaveBeenCalled();
    });

    it('moves nothing while the Unmapped pins load', () => {
      render(<Harness pins={[BIRTH]} />);

      expect(pick('anna')).toBeUndefined();
    });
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
    render(<Harness pins={[]} />);
    pickPlace();
    act(() => latestOf().search.onChange('Rietfontein, a'));
    expect(screen.getByRole('status').textContent).toContain('No pins at');
    pick('jan');
    expect(screen.queryByRole('status')).toBeNull();
  });

  // D12, D19
  it('closes the message when the field is empty', () => {
    render(<Harness pins={[]} />);
    pickPlace();
    act(() => latestOf().search.onChange(''));
    expect(latestOf().search.value).toBe('');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('gives each message its own toast', () => {
    render(<Harness pins={[]} />);
    pickPlace();

    const first = latestOf().message!.key;

    pickPlace();
    expect(latestOf().message!.key).toBe(first + 1);
  });

  // EXP-04
  describe('a Place pick', () => {
    const recent = pinAt('recent', '2026-05-01');
    const old = pinAt('old', '1850-03-01');

    it('sets the field to the name, centres the map and keeps the Map date (D4)', () => {
      render(<Harness pins={[recent]} />);

      const move = pickPlace()!;

      expect(latestOf().search.value).toBe('Rietfontein');
      expect(move).toEqual({ position: [18.4, -33.9] });
      expect(onClose).toHaveBeenCalledOnce();
      expect(screen.queryByRole('status')).toBeNull();
      expect(setMapDay).not.toHaveBeenCalled();
    });

    it('shows the name on the Map date in the field (D11)', () => {
      const renamed = {
        ...PLACE,
        id: 'place-renamed',
        names: [
          { name: 'Old name', to: { date1: '1900' } },
          { from: { date1: '1950' }, name: 'New name' },
        ],
      } as unknown as NamedPlace;

      render(<Harness pins={[recent]} places={[renamed]} />);
      pickPlace(MAP, renamed.id);

      expect(latestOf().search.value).toBe('New name');
    });

    it('offers the year of the nearest kept Pin, and "Jump to" sets the Map date (D2, D3)', () => {
      render(<Harness pins={[old]} />);
      pickPlace();

      expect(screen.getByRole('status').textContent).toContain(
        'No pins at Rietfontein in 2026.'
      );

      fireEvent.click(screen.getByRole('button', { name: 'Jump to 1855' }));
      expect(setMapDay).toHaveBeenCalledExactlyOnceWith(toDay('1855-03-01'));
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('says that the filters hide each Pin, and "Clear filters" clears them (D1, D3)', () => {
      render(<Harness keeps={() => false} pins={[recent]} />);
      pickPlace();

      expect(screen.getByRole('status').textContent).toContain(
        'Your filters hide the pins at Rietfontein.'
      );

      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(markFilterChange).toHaveBeenCalledOnce();
      expect(filters).toHaveBeenCalledExactlyOnceWith(NO_FILTERS);
      expect(onOpen).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('says that no Pin shows on the map, with no button (D8)', () => {
      render(<Harness pins={[]} />);
      pickPlace();

      expect(screen.getByRole('status').textContent).toBe(
        'No pins at Rietfontein.'
      );
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('keeps the map where it is for a Place outside the bounds (D8)', () => {
      render(<Harness pins={[recent]} />);

      const move = pickPlace(MAP, OUTSIDE_PLACE.id)!;

      expect(move.position).toBeUndefined();
      expect(move.day).toBeUndefined();
      expect(onClose).toHaveBeenCalledOnce();
    });

    it('closes the year message on a new Map date, and keeps the other two (D16)', () => {
      const { rerender } = render(<Harness pins={[old]} />);

      pickPlace();
      act(() => latestOf().search.onMapDay());
      expect(screen.queryByRole('status')).toBeNull();

      rerender(<Harness keeps={() => false} pins={[recent]} />);
      pickPlace();
      act(() => latestOf().search.onMapDay());
      expect(screen.getByRole('status').textContent).toContain('filters hide');

      rerender(<Harness pins={[]} />);
      pickPlace();
      act(() => latestOf().search.onMapDay());
      expect(screen.getByRole('status').textContent).toContain('No pins at');
    });

    it('closes the message when the field is empty (D3)', () => {
      render(<Harness pins={[]} />);
      pickPlace();
      act(() => latestOf().search.onChange(''));
      expect(screen.queryByRole('status')).toBeNull();
    });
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
