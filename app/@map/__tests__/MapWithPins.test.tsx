import type { ReactNode } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Layer } from '@ks/features/map/types';
import type { PersonSummary } from '@ks/lib/domain/persons/types.ts';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

const shell = vi.hoisted(() => vi.fn());
// The Map date that the shell mock passes to the popup callback.
const mapDay = vi.hoisted(() => ({ value: 0 }));
// What the shell gives a function `panel`: the move of a pick is a spy, and a close runs at once.
const shellMap = vi.hoisted(() => ({
  afterClose: (close: () => void) => close,
  foldSheet: vi.fn(),
  lastDay: 0,
  mapDay: 0,
  moveTo: vi.fn(),
  polity: () => undefined,
}));

// The form of the popup that the shell mock draws: a phone test sets `inline`.
const popupForm = vi.hoisted(() => ({
  value: 'floating' as 'floating' | 'inline',
}));

// The URL of the page is the source of `useSearchParams`: a test sets it with `history.replaceState`.
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock('@ks/features/map', async () => ({
  CLOSE_SELECTOR: (await import('@ks/features/map/components/OceanList'))
    .CLOSE_SELECTOR,
  focusPanel: vi.fn(),
  giveSelector: (await import('@ks/features/map/components/OceanList'))
    .giveSelector,
  GROUP_SELECTOR: (await import('@ks/features/map/components/OceanList'))
    .GROUP_SELECTOR,
  halosLayer: (await import('@ks/features/map/layers/halos')).halosLayer,
  MapShell: (props: {
    layers: Layer[];
    panel?: ((map: typeof shellMap) => ReactNode) | string;
    pin?: {
      popup: (
        form: 'floating' | 'inline',
        day: never,
        place?: { x: number; y: number }
      ) => ReactNode;
    };
    sheet?: (map: typeof shellMap) => ReactNode;
    toast?: unknown;
  }) => {
    shell(props);

    return (
      <div data-testid='map-shell'>
        {props.layers.map(layer => (
          <p data-layer={layer.id} data-testid='layer-row' key={layer.id}>
            {typeof layer.description === 'function'
              ? `${layer.description(toDay('1850-06-01'))} | ${layer.description(toDay('1860-06-01'))}`
              : layer.description}
          </p>
        ))}
        {props.toast as never}
        {typeof props.panel === 'function' ? props.panel(shellMap) : null}
        {props.pin?.popup(
          popupForm.value,
          mapDay.value as never,
          popupForm.value === 'floating' ? { x: 10, y: 20 } : undefined
        )}
        {props.sheet?.(shellMap)}
      </div>
    );
  },
  markFilterChange: vi.fn(),
  OCEAN_ID: (await import('@ks/features/map/layers/pins')).OCEAN_ID,
  OceanList: (await import('@ks/features/map/components/OceanList')).OceanList,
  PersonPanel: (await import('@ks/features/map/components/PersonPanel'))
    .PersonPanel,
  PersonSheet: (await import('@ks/features/map/components/PersonPanel'))
    .PersonSheet,
  pinsLayer: (await import('@ks/features/map/layers/pins')).pinsLayer,
  polityLayer: (await import('@ks/features/map/layers/polities')).polityLayer,
}));

const addPin = vi.hoisted(() => vi.fn());

vi.mock('@ks/app/@map/useAddPin', () => ({ useAddPin: addPin }));

const saveNames = vi.hoisted(() => vi.fn());

vi.mock('@ks/app/@map/actions', () => ({ savePlaceNamesAction: saveNames }));

import { MapWithPins } from '@ks/app/@map/MapWithPins';
import { QueryProvider } from '@ks/app/QueryProvider';
import {
  ReloadButton,
  ReloadLinksButton,
  ReloadPlacesButton,
} from '@ks/features/people/__tests__/readers';
import { useWritePin } from '@ks/features/pins';
import { polityPart } from '@ks/lib/design/samples.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { person } from '@ks/lib/domain/persons/__tests__/person';
import { ALL_EVENTS, NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { placeNamesInputSchema } from '@ks/lib/domain/places/schemas.mts';

// PIN-03, NFR-01. Data is synthetic.
const pinOf = (id: number, from: string, to: null | string) => ({
  date1: from.slice(0, 4),
  date2: to === null ? undefined : String(Number(to.slice(0, 4)) - 1),
  eventType: 'residence',
  id: `01900000-0000-7000-b000-00000000000${id}`,
  latitude: -33.9,
  longitude: 18.4,
  personId: `01900000-0000-7000-9000-00000000000${id}`,
  placeId: `01900000-0000-7000-a000-00000000000${id}`,
  qualifier: to === null ? 'EXACT' : 'FROM',
  span: { validFrom: toDay(from), validTo: to === null ? null : toDay(to) },
});
const PINS = [
  pinOf(1, '1840-01-01', '1855-01-01'),
  pinOf(2, '1900-01-01', '1910-01-01'),
  pinOf(3, '1950-01-01', null),
];
/** The answer of `/data/pins` for these Pins, with no Unmapped pin. */
const treeOf = (pins: unknown[]) => Response.json({ pins, unmapped: [] });
const TODAY = toDay('2026-10-21');
// What the shell gives a pick: the Map date is today, and no Polity data has loaded.
const MAP = {
  lastDay: TODAY,
  mapDay: TODAY,
  polity: () => undefined,
  setMapDay: vi.fn(),
};
const props = {
  coverage: [],
  email: 'a@example.test',
  initial: 'A',
  onSignOut: () => Promise.resolve(),
  sources: [],
};
// Synthetic Persons: the surname Rossouw is also the maiden name of the second Person.
const personOf = (id: number, fields: Partial<PersonSummary>) =>
  person({
    givenNames: 'Jan',
    id: `01900000-0000-7000-9000-00000000000${id}`,
    surname: 'Botha',
    ...fields,
  });
const idOf = ({ id }: PersonSummary) => id as MapPin['personId'];
const PEOPLE = [
  personOf(1, { born: '1850', died: '1910', surname: 'Rossouw' }),
  personOf(2, {
    givenNames: 'Anna',
    maidenName: 'Rossouw',
    surname: 'Botha',
  }),
  personOf(3, {
    givenNames: 'Pieter',
    surname: 'Rossau',
    variants: ['Rossouw'],
  }),
];
// Synthetic parent links: Person 1 is the parent of Person 2, and Person 2 of Person 3.
const LINKS = [
  {
    childId: PEOPLE[1].id,
    parentId: PEOPLE[0].id,
  },
  {
    childId: PEOPLE[2].id,
    parentId: PEOPLE[1].id,
  },
];
// `/data/pins` and the other URLs go to `fetchStub`, `/data/people` to `peopleStub` and
// `/data/parent-links` to `linksStub`, so each test counts the requests of each.
const fetchStub = vi.fn();
const peopleStub = vi.fn();
const linksStub = vi.fn();
const placesStub = vi.fn();
const routedFetch = (url: string, ...rest: unknown[]) => {
  if (url === '/data/people') return peopleStub(url);
  if (url === '/data/places') return placesStub(url);

  return url === '/data/parent-links'
    ? linksStub(url)
    : fetchStub(url, ...rest);
};
// The row text of the Pins layer at 1850 and at 1860.
const captions = () =>
  screen.queryAllByTestId('layer-row').find(row => row.dataset.layer === 'pins')
    ?.textContent;
const EMPTY = '0 of 0 shown on this date | 0 of 0 shown on this date';
const LOADED = '1 of 3 shown on this date | 0 of 3 shown on this date';

const renderMap = () =>
  render(
    <QueryProvider>
      <MapWithPins {...props} />
    </QueryProvider>
  );

beforeEach(() => {
  fetchStub.mockReset();
  peopleStub.mockReset();
  peopleStub.mockImplementation(() => Promise.resolve(Response.json(PEOPLE)));
  linksStub.mockReset();
  linksStub.mockImplementation(() => Promise.resolve(Response.json(LINKS)));
  placesStub.mockReset();
  placesStub.mockImplementation(() => Promise.resolve(Response.json([])));
  shell.mockClear();
  popupForm.value = 'floating';
  shellMap.foldSheet.mockReset();
  mapDay.value = TODAY;
  shellMap.lastDay = TODAY;
  shellMap.mapDay = TODAY;
  shellMap.moveTo.mockReset();
  window.history.replaceState(null, '', '/');
  addPin.mockReset();
  addPin.mockReturnValue({});
  vi.stubGlobal('fetch', routedFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MapWithPins', () => {
  // EXP-02
  it('passes the shell its props, and the Polities row, the Pins row and the halo row in order', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();

    expect(shell.mock.calls[0][0]).toMatchObject(props);
    expect(
      shell.mock.calls[0][0].layers.map((layer: Layer) => layer.id)
    ).toEqual(['polity-borders', 'pins', 'halos']);
    expect(
      screen
        .getAllByTestId('layer-row')
        .find(row => row.dataset.layer === 'halos')?.textContent
    ).toBe('Larger when a date is less sure');
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
  });

  // PIN-01
  it('passes the action and the panel of the add-pin hook', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    addPin.mockReturnValue({ action: 'ACTION', panel: 'PANEL' });
    renderMap();

    expect(shell.mock.calls[0][0]).toMatchObject({
      action: 'ACTION',
      panel: 'PANEL',
    });
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('shows "0 of 0" before the Pins load and counts them for the Map date after', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();

    expect(captions()).toBe(EMPTY);

    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
  });

  it('shows "0 of 0" and no message for a Tree with no Pins', async () => {
    fetchStub.mockResolvedValue(treeOf([]));
    renderMap();

    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(captions()).toBe(EMPTY);
  });

  it('sends one request for the Pins', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();

    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/data/pins');
  });

  // D2: B
  it('says the Pins did not load, and loads them again on "Try again"', async () => {
    fetchStub
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(treeOf(PINS));
    renderMap();

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain('Your pins did not load.');
    expect(alert.hasAttribute('data-placed')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  // PIN-05
  it('shows the save toast over the failed-load toast, then the failed-load toast again', async () => {
    fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();
    await screen.findByRole('alert');

    const onSaved = addPin.mock.calls.at(-1)![0];
    const part = (name?: string) => ({
      rows: name ? [{ name, polity: name }] : [],
      validFrom: toDay('1950-01-01'),
      validTo: toDay('1951-01-01'),
    });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => onSaved([part('Transvaal')]));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain(
      'Pin saved. Transvaal'
    );

    // A second save has its own toast and its own 4 seconds.
    act(() => vi.advanceTimersByTime(3000));
    act(() => onSaved([part('Transvaal'), part('Gauteng')]));
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole('status').textContent).toContain(
      'Pin saved. 2 polities'
    );

    // A save with no boundary on its date says so.
    act(() => onSaved([part()]));
    expect(screen.getByRole('status').textContent).toContain(
      'Pin saved. No boundary known on its date'
    );
    act(() => vi.advanceTimersByTime(4000));
    vi.useRealTimers();
    expect(screen.queryByRole('status')).toBeNull();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Your pins did not load.'
    );
  });

  it('shows the message again when "Try again" fails', async () => {
    fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();

    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledTimes(2);
    });
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Your pins did not load.'
    );
  });

  it('hides the message on Esc', async () => {
    fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();

    fireEvent.keyDown(await screen.findByRole('alert'), { key: 'Escape' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  // NFR-05
  it('places the message above the date sheet on a phone', async () => {
    const desktop = window.matchMedia;

    window.matchMedia = (() => ({
      addEventListener: () => {},
      matches: true,
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();

    expect((await screen.findByRole('alert')).hasAttribute('data-placed')).toBe(
      true
    );
    window.matchMedia = desktop;
  });
});

// EXP-04. Data is synthetic.
describe('the person search', () => {
  const lastShell = () => shell.mock.calls.at(-1)![0];
  // Only Person 1 has a Pin.
  const ONE_PIN = [PINS[0]];
  const ready = async () => {
    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });
  };
  // A desktop shows the panel for a pick, and the toasts of "no pins" are for a phone (EXP-04).
  const desktop = window.matchMedia;
  const phoneOn = () => {
    window.matchMedia = (() => ({
      addEventListener: () => {},
      matches: true,
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  };

  afterEach(() => {
    window.matchMedia = desktop;
  });

  // A Place that no Pin uses: a pick of it gives "No pins at Rietfontein."
  const EMPTY_PLACE = {
    id: '01900000-0000-7000-a000-0000000000f1',
    latitude: -33.9,
    longitude: 18.4,
    names: [{ name: 'Rietfontein' }],
    precision: 'farm',
    version: 1,
  };
  const NO_PINS_AT = 'No pins at Rietfontein.';

  const pickEmptyPlace = async () => {
    phoneOn();
    fetchStub.mockResolvedValue(treeOf(ONE_PIN));
    placesStub.mockResolvedValue(Response.json([EMPTY_PLACE]));
    renderMap();
    await ready();
    act(() => {
      lastShell().search.onPick({ id: EMPTY_PLACE.id, kind: 'place' }, MAP);
    });
  };

  it('disables the field while the Pins load, and enables it after', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();
    expect(lastShell().search.disabled).toBe(true);
    await ready();
  });

  it('keeps the field disabled after a failed Pin load', async () => {
    fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();
    await screen.findByRole('alert');
    expect(lastShell().search.disabled).toBe(true);
  });

  it('keeps the field disabled after a failed Persons load', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    peopleStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();
    await screen.findByText('Your people did not load.');
    expect(lastShell().search.disabled).toBe(true);
  });

  // D4, D13
  it('keeps the field disabled after a failed Places load, and shows the toast with "Try again"', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    placesStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();
    await screen.findByText('Your places did not load.');
    expect(lastShell().search.disabled).toBe(true);

    placesStub.mockResolvedValue(Response.json([]));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await ready();
    expect(placesStub).toHaveBeenCalledTimes(2);
  });

  it('keeps the field disabled while the Places load', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    placesStub.mockImplementation(() => new Promise(() => {}));
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    expect(lastShell().search.disabled).toBe(true);
  });

  // D13
  it('shows the Places toast after the Family links toast', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    linksStub.mockResolvedValue(new Response(null, { status: 401 }));
    placesStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();
    await screen.findByText('Your family links did not load.');
    expect(screen.queryByText('Your places did not load.')).toBeNull();
    fireEvent.keyDown(screen.getByRole('alert'), { key: 'Escape' });
    await screen.findByText('Your places did not load.');
  });

  // D9, D4
  it('picks a Place: the field gets its name and the message shows in the toast slot', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    placesStub.mockResolvedValue(
      Response.json([
        {
          id: PINS[0].placeId,
          latitude: -33.9,
          longitude: 18.4,
          names: [{ name: 'Rietfontein' }],
          precision: 'farm',
          version: 1,
        },
      ])
    );
    renderMap();
    await ready();

    let move: { position: number[] } | undefined;

    act(() => {
      move = lastShell().search.onPick(
        { id: PINS[0].placeId, kind: 'place' },
        MAP
      ).move;
    });
    expect(move!.position).toEqual([18.4, -33.9]);
    expect(lastShell().search.value).toBe('Rietfontein');
    expect(screen.getByRole('status').textContent).toContain(
      'No pins at Rietfontein in 2026.'
    );
  });

  it('shows the message of a pick in the toast slot', async () => {
    await pickEmptyPlace();
    expect(screen.getByRole('status').textContent).toBe(NO_PINS_AT);
  });

  // D15
  it('closes the message on a Pin save, and shows the save toast', async () => {
    await pickEmptyPlace();

    const onSaved = addPin.mock.calls.at(-1)![0];

    act(() =>
      onSaved([
        {
          rows: [{ name: 'Transvaal', polity: 'Transvaal' }],
          validFrom: toDay('1950-01-01'),
          validTo: toDay('1951-01-01'),
        },
      ])
    );
    expect(screen.getByRole('status').textContent).toContain('Pin saved');
    expect(screen.queryByText(NO_PINS_AT)).toBeNull();
  });

  // D16, D18
  it('closes the message on a change of the filters', async () => {
    await pickEmptyPlace();
    act(() => lastShell().filters.onChange(NO_FILTERS));
    expect(screen.queryByRole('status')).toBeNull();
  });

  // D17
  it('shows the error toast again when the message closes', async () => {
    phoneOn();
    fetchStub.mockResolvedValue(treeOf(ONE_PIN));
    placesStub.mockResolvedValue(Response.json([EMPTY_PLACE]));
    linksStub.mockResolvedValue(new Response(null, { status: 401 }));
    renderMap();
    await screen.findByText('Your family links did not load.');
    await ready();
    act(() => {
      lastShell().search.onPick({ id: EMPTY_PLACE.id, kind: 'place' }, MAP);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    screen.getByText(NO_PINS_AT);
    fireEvent.keyDown(screen.getByRole('status'), { key: 'Escape' });
    screen.getByText('Your family links did not load.');
  });

  it('opens the popup of the first Pin when the move ends', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();
    await ready();

    let move: { onEnd: () => void } | undefined;

    act(() => {
      move = lastShell().search.onPick(
        { id: PEOPLE[0].id, kind: 'person' },
        MAP
      ).move;
    });
    expect(lastShell().pin).toBeUndefined();
    act(() => move!.onEnd());
    expect(lastShell().pin.open.id).toBe(PINS[0].id);
  });
});

// PIN-02, #861 D3. Data is synthetic.
describe('the Pin popup', () => {
  const [FIRST, SECOND] = PINS;
  const DETAILS = {
    address: 'Farm Example, district Example',
    chain: [
      {
        rows: [{ name: 'Orange Free State', polity: 'ofs' }],
        validFrom: 1,
        validTo: 2,
      },
    ],
    eventType: 'residence',
    givenNames: 'Example',
    precision: 'farm',
    surname: 'Person',
  };
  // The names of the Place and the `version` of the one read that gave them: the details carry both (EXP-04).
  let placeNames: unknown[] = [];
  let placeVersion = 4;

  beforeEach(() => {
    placeNames = [];
    placeVersion = 4;
  });

  const answer = (url: string) => {
    if (url === '/data/pins') return Promise.resolve(treeOf(PINS));

    return Promise.resolve(
      url === `/data/pins/${FIRST.id}`
        ? Response.json({ ...DETAILS, placeNames, placeVersion })
        : Response.json({
            ...DETAILS,
            givenNames: 'Other',
            placeNames,
            placeVersion,
          })
    );
  };
  const lastShell = () => shell.mock.calls.at(-1)![0];
  const click = async (id: string) => {
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    act(() => lastShell().onOpenPin(id));
  };

  // EXP-01
  it('keeps a birth Pin open for 5 years after its date', async () => {
    const birth = {
      ...pinOf(4, '1850-01-01', '1851-01-01'),
      eventType: 'birth',
      qualifier: 'EXACT',
    };

    fetchStub.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/data/pins' ? treeOf([birth]) : Response.json(DETAILS)
      )
    );
    renderMap();
    await waitFor(() => {
      expect(captions()).toMatch(/^1 of 1 shown/);
    });
    act(() => lastShell().onOpenPin(birth.id));

    const { shown } = lastShell().pin;

    expect(shown).toEqual({
      validFrom: toDay('1845-01-01'),
      validTo: toDay('1856-01-01'),
    });
  });

  // EXP-01
  it('starts the Event window at 5 and follows a pick in the layer and the open Pin', async () => {
    const birth = {
      ...pinOf(4, '1850-01-01', '1851-01-01'),
      eventType: 'birth',
      qualifier: 'EXACT',
    };

    fetchStub.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/data/pins' ? treeOf([birth]) : Response.json(DETAILS)
      )
    );
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(
        '1 of 1 shown on this date | 0 of 1 shown on this date'
      );
    });
    expect(lastShell().eventWindow.value).toBe(5);
    act(() => lastShell().onOpenPin(birth.id));
    act(() => lastShell().eventWindow.onChange(10));
    expect(lastShell().eventWindow.value).toBe(10);
    expect(captions()).toBe(
      '1 of 1 shown on this date | 1 of 1 shown on this date'
    );
    expect(lastShell().pin.shown).toEqual({
      validFrom: toDay('1840-01-01'),
      validTo: toDay('1861-01-01'),
    });
  });

  it('sends no request for details until a Pin is clicked, then one for that Pin', async () => {
    fetchStub.mockImplementation(answer);
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/data/pins');
    expect(lastShell().pin).toBeUndefined();

    await click(FIRST.id);
    await screen.findByText('Farm Example, district Example');
    expect(fetchStub.mock.calls.map(([url]) => url)).toEqual([
      '/data/pins',
      `/data/pins/${FIRST.id}`,
    ]);
  });

  it('shows the Person, event type, both dates and the address', async () => {
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);

    await screen.findByRole('heading', { name: 'Example Person' });
    expect(screen.getByText('Residence').textContent).toBe('Residence');
    expect(screen.getByText('From 1840 to 1854').textContent).toBe(
      'From 1840 to 1854'
    );
    expect(screen.getByText('FROM 1840 TO 1854').textContent).toBe(
      'FROM 1840 TO 1854'
    );
    screen.getByText('Farm Example, district Example');
    // PIN-05
    screen.getByText('Orange Free State');
    expect(lastShell().pin.open).toEqual({
      id: FIRST.id,
      position: [18.4, -33.9],
    });
    // A residence is a Range event, so its shown days are its span.
    expect(lastShell().pin.shown).toEqual(FIRST.span);
  });

  // PIN-05
  it('shows a bar in place of the rows while the details load', async () => {
    fetchStub.mockImplementation((url: string) =>
      url === '/data/pins' ? answer(url) : new Promise(() => {})
    );
    renderMap();
    await click(FIRST.id);

    // The header, the address and the rows each show a bar.
    expect(await screen.findAllByTestId('loading-bar')).toHaveLength(3);
  });

  it('shows the event type and both date lines before the details arrive', async () => {
    fetchStub.mockImplementation((url: string) =>
      url === '/data/pins' ? answer(url) : new Promise(() => {})
    );
    renderMap();
    await click(FIRST.id);

    expect(screen.getByText('Residence').textContent).toBe('Residence');
    expect(screen.getByText('From 1840 to 1854').textContent).toBe(
      'From 1840 to 1854'
    );
    expect(screen.getByText('FROM 1840 TO 1854').textContent).toBe(
      'FROM 1840 TO 1854'
    );
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('says the details did not load, and asks again on "Try again"', async () => {
    let failing = true;

    fetchStub.mockImplementation((url: string) =>
      url !== '/data/pins' && failing
        ? Promise.resolve(new Response(null, { status: 404 }))
        : answer(url)
    );
    renderMap();
    await click(FIRST.id);

    within(await screen.findByRole('alert')).getByText(
      "Couldn't load this Pin"
    );
    expect(screen.getByText('From 1840 to 1854').textContent).toBe(
      'From 1840 to 1854'
    );

    failing = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('heading', { name: 'Example Person' });
    expect(
      fetchStub.mock.calls.filter(([url]) => url === `/data/pins/${FIRST.id}`)
    ).toHaveLength(2);
  });

  it('replaces the popup when another Pin is clicked', async () => {
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);
    await screen.findByRole('heading', { name: 'Example Person' });

    act(() => lastShell().onOpenPin(SECOND.id));
    await screen.findByRole('heading', { name: 'Other Person' });
    expect(
      screen.queryByRole('heading', { name: 'Example Person' })
    ).toBeNull();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('closes the popup, and ignores a click on a Pin the Tree does not hold', async () => {
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);
    await screen.findByRole('heading', { name: 'Example Person' });

    act(() => lastShell().onClosePin());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(lastShell().pin).toBeUndefined();

    act(() => lastShell().onOpenPin('missing'));
    expect(lastShell().pin).toBeUndefined();
  });

  it('closes from the Close button of the popup', async () => {
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // PIN-01
  it('gives the shell the click popup and the empty-click handler of the add-pin hook', async () => {
    const clicked = { popup: () => 'CLICK', position: [1, 2] };
    const onEmptyClick = vi.fn();

    addPin.mockReturnValue({ click: clicked, onEmptyClick });
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);

    expect(lastShell().click).toBe(clicked);
    expect(lastShell().onEmptyClick).toBe(onEmptyClick);
  });

  // PIN-01
  it('closes the click popup on a click on a Pin, and takes none from a phone', async () => {
    const closeClick = vi.fn();

    addPin.mockReturnValue({ closeClick });
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);
    expect(closeClick).toHaveBeenCalledOnce();

    addPin.mockReturnValue({});
    expect(() => act(() => lastShell().onOpenPin(SECOND.id))).not.toThrow();
  });

  // PIN-01, PIN-06
  it('gives "Add a pin here" the Place and precision of the Pin, and closes the popup', async () => {
    const addHere = vi.fn();

    addPin.mockReturnValue({ addHere });
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);
    await screen.findByRole('heading', { name: 'Example Person' });
    fireEvent.click(screen.getByRole('button', { name: 'Add a pin here' }));

    expect(addHere).toHaveBeenCalledExactlyOnceWith({
      id: FIRST.placeId,
      latitude: FIRST.latitude,
      longitude: FIRST.longitude,
      precision: 'farm',
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // PIN-02
  it('opens the edit panel for the Pin from "Edit", and closes the popup', async () => {
    const edit = vi.fn();

    addPin.mockReturnValue({ edit });
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);
    await screen.findByRole('heading', { name: 'Example Person' });
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(edit).toHaveBeenCalledExactlyOnceWith(
      FIRST.id,
      FIRST.placeId,
      undefined
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      fetchStub.mock.calls.filter(([url]) => String(url).endsWith('/edit'))
    ).toHaveLength(0);
  });

  // PIN-05, PIN-10
  describe('a Pin with an inferred Place', () => {
    const GIVER = {
      ...pinOf(1, '1850-01-01', null),
      date1: '1850',
      eventType: 'birth',
      qualifier: 'ABT',
    };
    const INFERRED = {
      ...pinOf(2, '1900-01-01', '1910-01-01'),
      inferredFrom: GIVER.id,
      latitude: GIVER.latitude,
      longitude: GIVER.longitude,
      placeId: GIVER.placeId,
    };
    const answerInferred = (url: string) =>
      Promise.resolve(
        url === '/data/pins'
          ? treeOf([GIVER, INFERRED])
          : Response.json({ ...DETAILS, chain: [], placeNames: [] })
      );
    const openInferred = async () => {
      fetchStub.mockImplementation(answerInferred);
      renderMap();
      await waitFor(() => {
        expect(shell.mock.calls.at(-1)![0].layers).toBeDefined();
      });
      await waitFor(() => {
        expect(captions()).not.toBe(EMPTY);
      });
      act(() => lastShell().onOpenPin(INFERRED.id));
    };

    it('reads the line with the name of the Pin that gave the Place, and shows no chain, no add and no edit', async () => {
      await openInferred();

      expect(
        await screen.findByText('Place inferred from Birth, about 1850')
      ).toBeVisible();
      expect(screen.queryByText('Orange Free State')).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'Add a pin here' })
      ).toBeNull();
      expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    });

    it('opens the edit form of the Pin from "Give a place", and closes the popup', async () => {
      const edit = vi.fn();

      addPin.mockReturnValue({ edit });
      await openInferred();
      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Give a place, Residence, from 1900 to 1909',
        })
      );

      // The inferred Place is not the Pin's own, so the form gets no Place id.
      expect(edit).toHaveBeenCalledExactlyOnceWith(
        INFERRED.id,
        undefined,
        true
      );
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    // PIN-05
    it('shows no chain, no add and no edit, when the Pins do not hold the Pin that gave the Place', async () => {
      fetchStub.mockImplementation(url =>
        url === '/data/pins'
          ? Promise.resolve(treeOf([INFERRED]))
          : answerInferred(url)
      );
      addPin.mockReturnValue({ addHere: vi.fn(), edit: vi.fn() });
      renderMap();
      await waitFor(() => {
        expect(captions()).not.toBe(EMPTY);
      });
      act(() => lastShell().onOpenPin(INFERRED.id));

      await screen.findByRole('button', {
        name: 'Give a place, Residence, from 1900 to 1909',
      });
      expect(screen.queryByText(/^Place inferred/)).toBeNull();
      expect(screen.queryByText('Orange Free State')).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'Add a pin here' })
      ).toBeNull();
      expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    });

    // NFR-05
    it('draws the line with no link in the inline form', async () => {
      addPin.mockReturnValue({ edit: vi.fn() });
      await openInferred();

      const { popup } = lastShell().pin;

      render(<div data-testid='inline'>{popup('inline', TODAY)}</div>, {
        wrapper: QueryProvider,
      });

      const inline = within(screen.getByTestId('inline'));

      expect(
        await inline.findByText('Place inferred from Birth, about 1850')
      ).toBeVisible();
      expect(inline.queryByRole('button', { name: /Give a place/ })).toBeNull();
    });

    it('draws no line while the details load', async () => {
      fetchStub.mockImplementation(url =>
        url === '/data/pins'
          ? Promise.resolve(treeOf([GIVER, INFERRED]))
          : new Promise(() => undefined)
      );
      renderMap();
      await waitFor(() => {
        expect(captions()).not.toBe(EMPTY);
      });
      act(() => lastShell().onOpenPin(INFERRED.id));

      expect(await screen.findByRole('dialog')).toBeVisible();
      expect(screen.queryByText(/Place inferred from/)).toBeNull();
      expect(screen.queryByRole('button', { name: /Give a place/ })).toBeNull();
    });
  });

  // PIN-01, PIN-02, NFR-03
  describe('after a write', () => {
    const NEW_PIN = pinOf(4, '1845-01-01', '1855-01-01');
    const Writer = () => {
      const write = useWritePin();

      return (
        <button onClick={() => write(NEW_PIN as never)} type='button'>
          write
        </button>
      );
    };
    const renderWithWriter = () =>
      render(
        <QueryProvider>
          <Writer />
          <MapWithPins {...props} />
        </QueryProvider>
      );

    it('counts the written Pin while the reload of /data/pins has not answered', async () => {
      fetchStub.mockResolvedValueOnce(treeOf(PINS));
      renderWithWriter();
      await waitFor(() => {
        expect(captions()).toBe(LOADED);
      });
      fetchStub.mockImplementation(() => new Promise(() => {}));

      fireEvent.click(screen.getByText('write'));

      await waitFor(() => {
        expect(captions()).toBe(
          '2 of 4 shown on this date | 0 of 4 shown on this date'
        );
      });
    });

    it('shows the toast of a failed reload and keeps the written Pin', async () => {
      fetchStub.mockResolvedValueOnce(treeOf(PINS));
      renderWithWriter();
      await waitFor(() => {
        expect(captions()).toBe(LOADED);
      });
      fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

      fireEvent.click(screen.getByText('write'));

      expect((await screen.findByRole('alert')).textContent).toContain(
        'Your pins did not load.'
      );
      expect(captions()).toBe(
        '2 of 4 shown on this date | 0 of 4 shown on this date'
      );
    });
  });

  describe('the Place line', () => {
    // EXP-04
    const PLACE_ID = FIRST.placeId;
    const OTHER_ID = '01900000-0000-7000-a000-0000000000c9';
    const ELIZABETH = [
      {
        id: PLACE_ID,
        latitude: -33.9,
        longitude: 25.6,
        names: placeNamesInputSchema.parse({
          names: [
            { from: '1820', name: 'Port Elizabeth', to: '2021' },
            { from: '2021', name: 'Gqeberha' },
          ],
          placeId: PLACE_ID,
        }).names,
        precision: 'town',
        version: 1,
      },
    ];
    const withPlaces = (places: unknown) =>
      placesStub.mockImplementation(() =>
        Promise.resolve(Response.json(places))
      );
    const openOn = async (year: string) => {
      fetchStub.mockImplementation(answer);
      mapDay.value = toDay(`${year}-01-01`);
      renderMap();
      await click(FIRST.id);
      await screen.findByText('Farm Example, district Example');
    };

    it('reads the name on the Map date, with no span, as a link that opens the dialog', async () => {
      withPlaces(ELIZABETH);
      await openOn('1950');

      expect((await screen.findByText('Port Elizabeth')).tagName).toBe(
        'BUTTON'
      );
      expect(screen.queryByText('1820–2021')).toBeNull();
    });

    it('reads the nearest name, then its span, when no name is valid', async () => {
      withPlaces(ELIZABETH);
      await openOn('1790');

      await screen.findByText('Port Elizabeth');
      expect(screen.getByText('1820–2021').className).toBe('small');
    });

    it('follows the Map date', async () => {
      withPlaces(ELIZABETH);
      await openOn('1950');
      await screen.findByText('Port Elizabeth');
      mapDay.value = toDay('2022-01-01');
      act(() => lastShell().eventWindow.onChange(10));
      await screen.findByText('Gqeberha');
      expect(screen.queryByText('Port Elizabeth')).toBeNull();
    });

    // Settle the Places response and the re-render that follows it.
    const loaded = async () => {
      await waitFor(() => {
        expect(placesStub).toHaveBeenCalled();
      });
      await act(async () => {
        await placesStub.mock.results[0]?.value;
        await new Promise(resolve => setTimeout(resolve, 20));
      });
    };

    it('shows no line for a Place with no name', async () => {
      withPlaces([{ ...ELIZABETH[0], names: [] }]);
      await openOn('1950');
      await loaded();
      expect(screen.queryByText('Port Elizabeth')).toBeNull();
      expect(screen.queryByText('Gqeberha')).toBeNull();
    });

    it('shows no line for the name of another Place', async () => {
      withPlaces([{ ...ELIZABETH[0], id: OTHER_ID }]);
      await openOn('1950');
      await loaded();
      expect(screen.queryByText('Port Elizabeth')).toBeNull();
    });

    it('shows no line while the Places load, then shows it', async () => {
      let release: (response: Response) => void = () => {};

      placesStub.mockImplementation(
        () =>
          new Promise<Response>(resolve => {
            release = resolve;
          })
      );
      await openOn('1950');
      expect(screen.queryByText('Port Elizabeth')).toBeNull();
      await act(async () => {
        release(Response.json(ELIZABETH));
      });
      await screen.findByText('Port Elizabeth');
    });

    it('shows no line after a failed load', async () => {
      placesStub.mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      await openOn('1950');
      await screen.findByText('Your places did not load.');
      expect(screen.queryByText('Port Elizabeth')).toBeNull();
    });

    it('drops the line when a reload fails after a load that worked', async () => {
      withPlaces(ELIZABETH);
      fetchStub.mockImplementation(answer);
      mapDay.value = toDay('1950-01-01');
      render(
        <QueryProvider>
          <MapWithPins {...props} />
          <ReloadPlacesButton />
        </QueryProvider>
      );
      await click(FIRST.id);
      await screen.findByText('Port Elizabeth');
      placesStub.mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      fireEvent.click(screen.getByRole('button', { name: 'Reload places' }));
      await screen.findByText('Your places did not load.');
      expect(screen.queryByText('Port Elizabeth')).toBeNull();
    });

    it('shows the same line in the inline form', async () => {
      withPlaces(ELIZABETH);
      await openOn('1790');
      await screen.findByText('Port Elizabeth');

      const { popup } = lastShell().pin;

      render(
        <div data-testid='inline'>{popup('inline', toDay('1790-01-01'))}</div>,
        { wrapper: QueryProvider }
      );

      const inline = within(screen.getByTestId('inline'));

      expect((await inline.findByText('Port Elizabeth')).textContent).toBe(
        'Port Elizabeth'
      );
      expect(inline.getByText('1820–2021').className).toBe('small');
    });

    it('shows no line in the inline form for a Place with no name', async () => {
      withPlaces([{ ...ELIZABETH[0], names: [] }]);
      await openOn('1950');
      await waitFor(() => {
        expect(placesStub).toHaveBeenCalled();
      });

      const { popup } = lastShell().pin;

      render(
        <div data-testid='inline'>{popup('inline', toDay('1950-01-01'))}</div>,
        { wrapper: QueryProvider }
      );

      const inline = within(screen.getByTestId('inline'));

      await inline.findByText('Farm Example, district Example');
      expect(inline.queryByText('Port Elizabeth')).toBeNull();
      expect(inline.queryByText('Gqeberha')).toBeNull();
    });

    describe('the Place names dialog', () => {
      // EXP-04, M3.3.15
      const field = () => screen.getAllByLabelText('Name');
      const press = (name: string) =>
        fireEvent.click(screen.getByRole('button', { hidden: true, name }));
      const popupOpen = () =>
        screen.queryByRole('heading', { name: 'Example Person' });
      const detailCallsOf = (id: string) =>
        fetchStub.mock.calls.filter(([url]) => url === `/data/pins/${id}`)
          .length;
      const detailCalls = () => detailCallsOf(FIRST.id);

      beforeEach(() => {
        saveNames.mockReset();
        saveNames.mockResolvedValue({ ok: true, value: {} });
        // Unless a test says otherwise, the Place has its two names at version 1.
        placeNames = ELIZABETH[0].names;
        placeVersion = 1;
      });

      it('opens with the names of the Place and closes the popup', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Port Elizabeth'));

        expect(field().map(input => (input as HTMLInputElement).value)).toEqual(
          ['Port Elizabeth', 'Gqeberha']
        );
        screen.getByRole('heading', { hidden: true, name: 'Place names' });
        expect(popupOpen()).toBeNull();
      });

      it('opens one empty row for "Name this place", and saves the text of the rows with the version of the details', async () => {
        placeNames = [];
        placeVersion = 4;
        withPlaces([]);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Name this place'));

        expect(field()).toHaveLength(1);
        fireEvent.change(field()[0], { target: { value: 'Rietfontein' } });
        press('Save');

        await waitFor(() => expect(saveNames).toHaveBeenCalledTimes(1));
        expect(saveNames).toHaveBeenCalledWith({
          input: {
            names: [{ from: '', name: 'Rietfontein', to: '' }],
            placeId: PLACE_ID,
          },
          version: 4,
        });
      });

      // EXP-04, D7: one read gives the rows and the version, so a stale held read of the Places cannot pair them.
      it('takes the rows and the version from the details, not from the held Places', async () => {
        placeNames = [{ name: 'Nelson Mandela Bay' }];
        placeVersion = 2;
        // The held Places still say that the Place has no name: another tab named it since.
        withPlaces([]);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Name this place'));

        expect(field().map(input => (input as HTMLInputElement).value)).toEqual(
          ['Nelson Mandela Bay']
        );
        press('Save');

        await waitFor(() => expect(saveNames).toHaveBeenCalledTimes(1));
        expect(saveNames.mock.calls[0][0].version).toBe(2);
      });

      // EXP-04: a second Pin at the same Place holds the old `version` too.
      it('marks the details of every Pin as stale after a save', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        act(() => lastShell().onOpenPin(SECOND.id));
        await screen.findByRole('heading', { name: 'Other Person' });
        act(() => lastShell().onOpenPin(FIRST.id));
        fireEvent.click(await screen.findByText('Port Elizabeth'));
        press('Save');
        await screen.findByRole('heading', { name: 'Example Person' });
        act(() => lastShell().onOpenPin(SECOND.id));

        await waitFor(() => expect(detailCallsOf(SECOND.id)).toBe(2));
      });

      it('opens the popup of the same Pin again after a save, and loads the Places and the details again', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Port Elizabeth'));
        press('Save');

        expect(
          await screen.findByRole('heading', { name: 'Example Person' })
        ).toBeVisible();
        await waitFor(() => expect(placesStub).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(detailCalls()).toBe(2));
      });

      it('opens the popup again when the dialog closes with no change', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Port Elizabeth'));
        press('Cancel');

        await screen.findByRole('heading', { name: 'Example Person' });
        expect(saveNames).not.toHaveBeenCalled();
      });

      it('opens the popup again after "Leave without saving"', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Port Elizabeth'));
        fireEvent.change(field()[0], { target: { value: 'Algoa Bay' } });
        press('Cancel');
        press('Leave without saving');

        expect(
          await screen.findByRole('heading', { name: 'Example Person' })
        ).toBeVisible();
      });

      it('keeps the dialog and loads nothing again when a save conflicts, then Reload puts the saved names in the rows', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Port Elizabeth'));
        saveNames.mockResolvedValue({ error: 'conflict', ok: false });
        press('Save');
        await screen.findByText('These names changed while you were editing');
        expect(popupOpen()).toBeNull();
        // Another save changed the names. The details give the saved names and their version.
        placeNames = [{ name: 'Nelson Mandela Bay' }];
        placeVersion = 2;
        press('Reload');

        await waitFor(() =>
          expect(
            field().map(input => (input as HTMLInputElement).value)
          ).toEqual(['Nelson Mandela Bay'])
        );
        press('Save');
        await waitFor(() => expect(saveNames).toHaveBeenCalledTimes(2));
        expect(saveNames.mock.calls[1][0].version).toBe(2);
      });

      it('puts the names and the version of the details in the rows on Reload', async () => {
        placeNames = [];
        placeVersion = 4;
        withPlaces([]);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Name this place'));
        fireEvent.change(field()[0], { target: { value: 'Rietfontein' } });
        saveNames.mockResolvedValueOnce({ error: 'conflict', ok: false });
        press('Save');
        await screen.findByText('These names changed while you were editing');
        fetchStub.mockImplementation((url: string) =>
          Promise.resolve(
            url === `/data/pins/${FIRST.id}`
              ? Response.json({ ...DETAILS, placeNames: [], placeVersion: 9 })
              : treeOf(PINS)
          )
        );
        press('Reload');
        await waitFor(() =>
          expect(screen.queryAllByLabelText('Name')).toHaveLength(0)
        );
        press('Add a name');
        fireEvent.change(field()[0], { target: { value: 'Rietfontein' } });
        press('Save');

        await waitFor(() => expect(saveNames).toHaveBeenCalledTimes(2));
        expect(saveNames.mock.calls[1][0].version).toBe(9);
      });

      it('shows the failed save when the action rejects', async () => {
        withPlaces(ELIZABETH);
        await openOn('1950');
        fireEvent.click(await screen.findByText('Port Elizabeth'));
        saveNames.mockRejectedValue(new Error('down'));
        press('Save');

        expect(
          await screen.findByText("Couldn't save the names")
        ).toBeVisible();
      });

      it('gives no link before the Places load, nor while the details load', async () => {
        let release: (response: Response) => void = () => {};

        placesStub.mockImplementation(
          () =>
            new Promise<Response>(resolve => {
              release = resolve;
            })
        );
        await openOn('1950');
        expect(screen.queryByText('Name this place')).toBeNull();
        await act(async () => {
          release(Response.json([]));
        });
        await screen.findByText('Name this place');
      });

      it('gives no link while the details load', async () => {
        withPlaces([]);
        fetchStub.mockImplementation((url: string) =>
          url === '/data/pins'
            ? Promise.resolve(treeOf(PINS))
            : new Promise<Response>(() => {})
        );
        mapDay.value = toDay('1950-01-01');
        renderMap();
        await click(FIRST.id);
        await waitFor(() => expect(placesStub).toHaveBeenCalled());
        await act(async () => {
          await new Promise(resolve => setTimeout(resolve, 20));
        });

        expect(screen.queryByText('Name this place')).toBeNull();
      });

      it('gives the inline form no link', async () => {
        withPlaces(ELIZABETH);
        await openOn('1790');
        await screen.findByText('Port Elizabeth');

        const { popup } = lastShell().pin;

        render(
          <div data-testid='inline'>
            {popup('inline', toDay('1790-01-01'))}
          </div>,
          { wrapper: QueryProvider }
        );

        const inline = within(screen.getByTestId('inline'));

        expect((await inline.findByText('Port Elizabeth')).tagName).toBe('P');
      });
    });
  });

  // NFR-05
  it('draws the inline form when the shell gives no place', async () => {
    fetchStub.mockImplementation(answer);
    renderMap();
    await click(FIRST.id);

    const { popup } = lastShell().pin;

    render(<div data-testid='inline'>{popup('inline', TODAY)}</div>, {
      wrapper: QueryProvider,
    });
    expect(
      await within(screen.getByTestId('inline')).findByRole('group', {
        name: 'Pin details',
      })
    ).toBeVisible();
  });
});

// EXP-03
describe('the filters', () => {
  const lastShell = () => shell.mock.calls.at(-1)![0];
  const withoutResidence = {
    ...NO_FILTERS,
    events: ALL_EVENTS.filter(event => event !== 'residence'),
  };
  const loaded = async () => {
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
  };

  it('starts with each chip on', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();
    await loaded();
    expect(lastShell().filters.value).toEqual(NO_FILTERS);
  });

  it('gives the layer the kept Pins only, and sends no request', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();
    await loaded();
    act(() => lastShell().filters.onChange(withoutResidence));
    expect(captions()).toBe(
      '0 of 3 shown on this date | 0 of 3 shown on this date'
    );
    expect(lastShell().filters.value).toBe(withoutResidence);
    act(() => lastShell().filters.onChange(NO_FILTERS));
    expect(captions()).toBe(LOADED);
    expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/data/pins');
  });

  it('closes the popup of a Pin that the filters hide, and keeps one that they keep', async () => {
    fetchStub.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/data/pins'
          ? treeOf(PINS)
          : Response.json({ eventType: 'residence', givenNames: 'A' })
      )
    );
    renderMap();
    await loaded();
    act(() => lastShell().onOpenPin(PINS[0].id));
    expect(lastShell().pin).toMatchObject({ open: { id: PINS[0].id } });
    act(() =>
      lastShell().filters.onChange({ ...NO_FILTERS, events: ['birth'] })
    );
    expect(lastShell().pin).toBeUndefined();
  });

  it('keeps the popup of a Pin that the filters keep', async () => {
    fetchStub.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/data/pins'
          ? treeOf(PINS)
          : Response.json({ eventType: 'residence', givenNames: 'A' })
      )
    );
    renderMap();
    await loaded();
    act(() => lastShell().onOpenPin(PINS[0].id));
    act(() =>
      lastShell().filters.onChange({ ...NO_FILTERS, events: ['residence'] })
    );
    expect(lastShell().pin).toMatchObject({ open: { id: PINS[0].id } });
  });

  it('gives the shell no `nearest` before a Pin loads, or for a Tree with no Pins', async () => {
    fetchStub.mockResolvedValue(treeOf([]));
    renderMap();
    expect(lastShell().filters.nearest).toBeUndefined();
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledOnce();
    });
    expect(lastShell().filters.nearest).toBeUndefined();
  });

  it('gives `nearest` the nearest day of a kept Pin', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();
    await loaded();
    // Pin 1 shows from 1840-01-01 to 1855-01-01 (a Range event).
    expect(lastShell().filters.nearest(toDay('1860-01-01'), TODAY)).toBe(
      toDay('1854-12-31')
    );
    act(() => lastShell().filters.onChange(withoutResidence));
    expect(
      lastShell().filters.nearest(toDay('1860-01-01'), TODAY)
    ).toBeUndefined();
  });

  describe('the ocean group', () => {
    // An Unmapped pin of Person 1: a residence from 1840 to 1855.
    const placed = pinOf(1, '1840-01-01', '1855-01-01');
    const UNMAPPED = {
      date1: placed.date1,
      date2: placed.date2,
      eventType: placed.eventType,
      id: '01900000-0000-7000-b000-0000000000f1',
      personId: placed.personId,
      qualifier: placed.qualifier,
      span: placed.span,
    };
    const tree = (pins: unknown[], unmapped: unknown[]) =>
      Response.json({ pins, unmapped });
    const Reloader = () => {
      const write = useWritePin();

      return (
        <button onClick={() => write()} type='button'>
          reload
        </button>
      );
    };
    const renderWithReloader = () =>
      render(
        <QueryProvider>
          <Reloader />
          <MapWithPins {...props} />
        </QueryProvider>
      );
    const groupsOn = (day: string) =>
      lastShell()
        .layers.find((layer: Layer) => layer.id === 'pins')
        .markers(toDay(day), undefined, () => {})
        .filter(({ key }: { key: string }) => key === 'ocean');
    const countOn = (day: string) => groupsOn(day)[0]?.node.props.count;

    // PIN-10
    it('passes the Unmapped pins to the Pins row, and counts them in both numbers', async () => {
      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED]));
      renderMap();
      await waitFor(() => {
        expect(captions()).toBe(
          '2 of 4 shown on this date | 0 of 4 shown on this date'
        );
      });
      expect(groupsOn('1850-06-01')).toHaveLength(1);
      expect(groupsOn('1860-06-01')).toHaveLength(0);
      expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/data/pins');
    });

    // EXP-03
    it('counts the kept Unmapped pins only', async () => {
      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED]));
      renderMap();
      await waitFor(() => {
        expect(groupsOn('1850-06-01')).toHaveLength(1);
      });
      act(() =>
        lastShell().filters.onChange({ ...NO_FILTERS, events: ['birth'] })
      );
      expect(groupsOn('1850-06-01')).toHaveLength(0);
    });

    // EXP-03
    it('counts the Unmapped pins of the Persons that a surname keeps', async () => {
      const second = {
        ...UNMAPPED,
        id: '01900000-0000-7000-b000-0000000000f2',
        personId: idOf(PEOPLE[1]),
      };

      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED, second]));
      renderMap();
      await waitFor(() => {
        expect(lastShell().filters.people.disabled).toBe(false);
        expect(countOn('1850-06-01')).toBe(2);
      });
      act(() =>
        lastShell().filters.onChange({ ...NO_FILTERS, surnames: ['Botha'] })
      );
      expect(countOn('1850-06-01')).toBe(1);
    });

    // PIN-10
    it('opens the list on a press on the group, as the open Pin "ocean", and closes it on a press on a Pin', async () => {
      mapDay.value = toDay('1850-06-01');
      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED]));
      renderMap();
      await waitFor(() => expect(groupsOn('1850-06-01')).toHaveLength(1));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(lastShell().pin).toBeUndefined();
      act(() => lastShell().onOpenPin('ocean'));
      expect(lastShell().pin.open.id).toBe('ocean');
      expect(lastShell().pin.ownEscape).toBe(true);
      screen.getByRole('dialog', { name: 'Pins with no known place' });
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      act(() => lastShell().onOpenPin(PINS[0].id));
      expect(lastShell().pin.open.id).toBe(PINS[0].id);
      expect(
        screen.queryByRole('dialog', { name: 'Pins with no known place' })
      ).toBeNull();
    });

    // PIN-02
    it('opens the edit form with "Place not known" off from "Give a place" of a row', async () => {
      const edit = vi.fn();

      mapDay.value = toDay('1850-06-01');
      addPin.mockReturnValue({ edit });
      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED]));
      renderMap();
      await waitFor(() => expect(groupsOn('1850-06-01')).toHaveLength(1));
      act(() => lastShell().onOpenPin('ocean'));
      fireEvent.click(screen.getByRole('button', { name: /Give a place/ }));
      expect(edit).toHaveBeenCalledExactlyOnceWith(
        UNMAPPED.id,
        undefined,
        true
      );
    });

    // PIN-10
    it('closes the list on a close of the Pin popup, and closes the click popup when it opens', async () => {
      const closeClick = vi.fn();

      mapDay.value = toDay('1850-06-01');
      addPin.mockReturnValue({ closeClick });
      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED]));
      renderMap();
      await waitFor(() => expect(groupsOn('1850-06-01')).toHaveLength(1));
      act(() => lastShell().onOpenPin('ocean'));
      expect(closeClick).toHaveBeenCalled();
      act(() => lastShell().onClosePin());
      expect(lastShell().pin).toBeUndefined();
    });

    // PIN-10
    it('gives `nearest` a day on which only an Unmapped pin shows', async () => {
      fetchStub.mockResolvedValue(tree([], [UNMAPPED]));
      renderMap();
      await waitFor(() => {
        expect(lastShell().filters.nearest?.(toDay('1900-01-01'), TODAY)).toBe(
          toDay('1854-12-31')
        );
      });
    });

    // PIN-10
    it('counts a saved Pin with no Place after the reload', async () => {
      fetchStub.mockResolvedValueOnce(tree(PINS, []));
      renderWithReloader();
      await waitFor(() => {
        expect(captions()).toBe(LOADED);
      });
      fetchStub.mockResolvedValue(tree(PINS, [UNMAPPED]));
      fireEvent.click(screen.getByText('reload'));
      await waitFor(() => {
        expect(groupsOn('1850-06-01')).toHaveLength(1);
      });
    });

    // PIN-10
    it('keeps the group after a failed reload (D9)', async () => {
      fetchStub.mockResolvedValueOnce(tree(PINS, [UNMAPPED]));
      renderWithReloader();
      await waitFor(() => {
        expect(groupsOn('1850-06-01')).toHaveLength(1);
      });
      fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
      fireEvent.click(screen.getByText('reload'));
      await screen.findByText('Your pins did not load.');
      expect(groupsOn('1850-06-01')).toHaveLength(1);
    });

    // PIN-10
    it('draws no group after a failed first load', async () => {
      fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
      renderMap();
      await screen.findByText('Your pins did not load.');
      expect(groupsOn('1850-06-01')).toHaveLength(0);
    });
  });

  describe('Person and Surname', () => {
    const peopleLoaded = async () => {
      await loaded();
      await waitFor(() => {
        expect(lastShell().filters.people.disabled).toBe(false);
      });
    };
    const only = (extra: Partial<typeof NO_FILTERS>) =>
      act(() => lastShell().filters.onChange({ ...NO_FILTERS, ...extra }));
    const NONE = '0 of 3 shown on this date | 0 of 3 shown on this date';

    it('lists Anyone, then each Person in the order of the names, with the labels', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      renderMap();
      await peopleLoaded();

      expect(lastShell().filters.people.choices).toEqual([
        { label: 'Anyone', value: '' },
        { label: 'Botha, Anna', value: PEOPLE[1].id },
        { label: 'Rossau, Pieter', value: PEOPLE[2].id },
        { label: 'Rossouw, Jan (1850–1910)', value: PEOPLE[0].id },
      ]);
      expect(lastShell().filters.people.helper).toBe(
        'Matches spelling variants too'
      );
      expect(peopleStub).toHaveBeenCalledExactlyOnceWith('/data/people');
    });

    it('disables both fields while the Persons load, with no message', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      peopleStub.mockImplementation(() => new Promise(() => {}));
      renderMap();
      await loaded();

      expect(lastShell().filters.people.disabled).toBe(true);
      expect(lastShell().filters.people.choices).toEqual([
        { label: 'Anyone', value: '' },
      ]);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('shows only the Pins of the picked Person', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      renderMap();
      await peopleLoaded();
      only({ person: idOf(PEOPLE[0]) });
      expect(captions()).toBe(LOADED);
      only({ person: idOf(PEOPLE[1]) });
      expect(captions()).toBe(NONE);
    });

    it('shows the Pins of each Person that a token matches, and no request goes out', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      renderMap();
      await peopleLoaded();
      only({ surnames: ['rossouw'] });
      expect(captions()).toBe(LOADED);
      only({ surnames: ['Botha'] });
      expect(captions()).toBe(NONE);
      only({ surnames: ['Ross'] });
      expect(captions()).toBe(NONE);
      only({ person: idOf(PEOPLE[0]), surnames: ['Botha'] });
      expect(captions()).toBe(NONE);
      expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/data/pins');
      expect(peopleStub).toHaveBeenCalledOnce();
    });

    it('lists the spellings of the kept Persons in the line under Surname', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      renderMap();
      await peopleLoaded();
      only({ surnames: ['rossouw'] });
      expect(lastShell().filters.people.helper).toBe(
        'Matches spelling variants too (Rossouw, Botha, Rossau)'
      );
      only({ surnames: ['Smit'] });
      expect(lastShell().filters.people.helper).toBe(
        'Matches spelling variants too'
      );
    });

    it('closes the popup of a Pin that a token hides', async () => {
      fetchStub.mockImplementation((url: string) =>
        Promise.resolve(
          url === '/data/pins'
            ? treeOf(PINS)
            : Response.json({ eventType: 'residence', givenNames: 'A' })
        )
      );
      renderMap();
      await peopleLoaded();
      act(() => lastShell().onOpenPin(PINS[0].id));
      only({ surnames: ['Rossouw'] });
      expect(lastShell().pin).toMatchObject({ open: { id: PINS[0].id } });
      only({ surnames: ['Botha'] });
      expect(lastShell().pin).toBeUndefined();
    });

    it('lists only Anyone for a Tree with no Persons, and nothing fails', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      peopleStub.mockImplementation(() => Promise.resolve(Response.json([])));
      renderMap();
      await peopleLoaded();

      expect(lastShell().filters.people.choices).toEqual([
        { label: 'Anyone', value: '' },
      ]);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    // D3
    it('disables both fields after a failed load, and "Try again" asks again', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      peopleStub
        .mockImplementationOnce(() =>
          Promise.resolve(new Response(null, { status: 401 }))
        )
        .mockImplementation(() => Promise.resolve(Response.json(PEOPLE)));
      renderMap();

      const alert = await screen.findByRole('alert');

      expect(alert.textContent).toContain('Your people did not load.');
      expect(lastShell().filters.people.disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await waitFor(() => {
        expect(lastShell().filters.people.disabled).toBe(false);
      });
      expect(screen.queryByRole('alert')).toBeNull();
      expect(peopleStub).toHaveBeenCalledTimes(2);
    });

    // D3: TanStack Query keeps the old Persons after a reload that fails.
    it('disables both fields after a reload that fails', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      render(
        <QueryProvider>
          <MapWithPins {...props} />
          <ReloadButton />
        </QueryProvider>
      );
      await peopleLoaded();
      peopleStub.mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

      expect((await screen.findByRole('alert')).textContent).toContain(
        'Your people did not load.'
      );
      expect(lastShell().filters.people.disabled).toBe(true);
    });

    it('hides the People toast on Esc, and shows the Pins toast first', async () => {
      fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
      peopleStub.mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      renderMap();

      expect((await screen.findByRole('alert')).textContent).toContain(
        'Your pins did not load.'
      );
      fireEvent.keyDown(screen.getByRole('alert'), { key: 'Escape' });
      expect((await screen.findByRole('alert')).textContent).toContain(
        'Your people did not load.'
      );
      fireEvent.keyDown(screen.getByRole('alert'), { key: 'Escape' });
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  // EXP-03, PPL-02
  describe('Branch', () => {
    const branchReady = async () => {
      await loaded();
      await waitFor(() => {
        expect(lastShell().filters.people.branchDisabled).toBe(false);
      });
    };
    const branch = (extra: Partial<typeof NO_FILTERS>) =>
      act(() => lastShell().filters.onChange({ ...NO_FILTERS, ...extra }));

    it('keeps the Pins of X and of each descendant, and of X and each ancestor, with no other request', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      renderMap();
      await branchReady();
      branch({ branch: 'descendants', branchPerson: idOf(PEOPLE[1]) });
      expect(captions()).toBe(
        '0 of 3 shown on this date | 0 of 3 shown on this date'
      );
      branch({ branch: 'ancestors', branchPerson: idOf(PEOPLE[0]) });
      expect(captions()).toBe(LOADED);
      expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/data/pins');
      expect(linksStub).toHaveBeenCalledExactlyOnceWith('/data/parent-links');
    });

    it('lists "Choose a person" first in the choices of the second field', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      renderMap();
      await branchReady();

      expect(lastShell().filters.people.branchChoices[0]).toEqual({
        label: 'Choose a person',
        value: '',
      });
    });

    // D4
    it('disables Branch while the links load, with no message', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      linksStub.mockImplementation(() => new Promise(() => {}));
      renderMap();
      await loaded();
      await waitFor(() => {
        expect(lastShell().filters.people.disabled).toBe(false);
      });

      expect(lastShell().filters.people.branchDisabled).toBe(true);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    // D4
    it('disables Branch while the Persons fail, and leaves Person and Surname to the Persons', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      peopleStub.mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      renderMap();

      expect((await screen.findByRole('alert')).textContent).toContain(
        'Your people did not load.'
      );
      expect(lastShell().filters.people.branchDisabled).toBe(true);
    });

    // D4
    it('shows the links toast after a failed load, and "Try again" enables Branch', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      linksStub
        .mockImplementationOnce(() =>
          Promise.resolve(new Response(null, { status: 401 }))
        )
        .mockImplementation(() => Promise.resolve(Response.json(LINKS)));
      renderMap();

      expect((await screen.findByRole('alert')).textContent).toContain(
        'Your family links did not load.'
      );
      expect(lastShell().filters.people.branchDisabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await waitFor(() => {
        expect(lastShell().filters.people.branchDisabled).toBe(false);
      });
      expect(screen.queryByRole('alert')).toBeNull();
      expect(linksStub).toHaveBeenCalledTimes(2);
    });

    it('shows the links toast after the Pins and the Persons toasts', async () => {
      for (const stub of [fetchStub, peopleStub, linksStub]) {
        stub.mockImplementation(() =>
          Promise.resolve(new Response(null, { status: 401 }))
        );
      }
      renderMap();

      for (const text of [
        'Your pins did not load.',
        'Your people did not load.',
        'Your family links did not load.',
      ]) {
        expect((await screen.findByRole('alert')).textContent).toContain(text);
        fireEvent.keyDown(screen.getByRole('alert'), { key: 'Escape' });
      }
      expect(screen.queryByRole('alert')).toBeNull();
    });

    // D5
    it('asks again for the links that a saved link marks as stale', async () => {
      fetchStub.mockResolvedValue(treeOf(PINS));
      render(
        <QueryProvider>
          <MapWithPins {...props} />
          <ReloadLinksButton />
        </QueryProvider>
      );
      await branchReady();
      branch({ branch: 'ancestors', branchPerson: idOf(PEOPLE[2]) });
      expect(captions()).toBe(LOADED);
      linksStub.mockImplementation(() => Promise.resolve(Response.json([])));
      fireEvent.click(screen.getByRole('button', { name: 'Reload links' }));
      await waitFor(() => {
        expect(captions()).toBe(
          '0 of 3 shown on this date | 0 of 3 shown on this date'
        );
      });
      expect(linksStub).toHaveBeenCalledTimes(2);
    });

    it('closes the popup of a Pin that the branch hides', async () => {
      fetchStub.mockImplementation((url: string) =>
        Promise.resolve(
          url === '/data/pins'
            ? treeOf(PINS)
            : Response.json({ eventType: 'residence', givenNames: 'A' })
        )
      );
      renderMap();
      await branchReady();
      act(() => lastShell().onOpenPin(PINS[0].id));
      branch({ branch: 'descendants', branchPerson: idOf(PEOPLE[1]) });
      expect(lastShell().pin).toBeUndefined();
    });
  });

  it('gives `nearest` no day after the last day', async () => {
    fetchStub.mockResolvedValue(treeOf(PINS));
    renderMap();
    await loaded();
    // Each Pin starts in 1840 or later.
    expect(lastShell().filters.nearest(toDay('1700-01-01'), TODAY)).toBe(
      toDay('1840-01-01')
    );
    expect(
      lastShell().filters.nearest(toDay('1700-01-01'), toDay('1800-01-01'))
    ).toBeUndefined();
  });
});

// EXP-05, MAP-10
describe('the Person panel', () => {
  const OWNER = PEOPLE[0];
  const LISTED = [
    { ...PINS[0], chain: [], placeName: 'Example Place' },
    { ...PINS[1], chain: [], placeName: 'Other Place' },
  ];
  const DETAILS = {
    address: 'Farm Example',
    chain: [],
    eventType: 'residence',
    givenNames: 'Jan',
    placeNames: [],
    placeVersion: 1,
    precision: 'farm',
    surname: 'Rossouw',
  };
  const personRoute = vi.fn();
  const lastShell = () => shell.mock.calls.at(-1)![0];
  const panel = () =>
    screen.queryByRole('complementary', { name: 'Person panel' });
  const setUrl = (id: string) =>
    window.history.replaceState(null, '', `/?person=${id}`);

  beforeEach(() => {
    personRoute.mockReset();
    personRoute.mockImplementation(() =>
      Promise.resolve(
        Response.json({ person: OWNER, pins: LISTED, unmapped: [] })
      )
    );
    fetchStub.mockImplementation((url: string) => {
      if (url === '/data/pins') return Promise.resolve(treeOf(PINS));

      return url.startsWith('/data/people/')
        ? personRoute(url)
        : Promise.resolve(Response.json(DETAILS));
    });
  });

  const openPopup = async (pin: (typeof PINS)[number]) => {
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    act(() => lastShell().onOpenPin(pin.id));
  };

  it('opens from the name of a popup, with the id in the URL, the name in the header and the popup open', async () => {
    personRoute.mockImplementation(() => new Promise(() => {}));
    await openPopup(PINS[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Jan Rossouw' }));

    expect(window.location.search).toBe(`?person=${OWNER.id}`);
    expect(
      within(panel()!).getByRole('heading', { name: 'Jan Rossouw' })
    ).toHaveTextContent('Jan Rossouw');
    expect(lastShell().pin.open.id).toBe(PINS[0].id);
  });

  it('opens from the URL, lists the Pins of the Person, and shows no name while it loads', async () => {
    setUrl(OWNER.id);
    personRoute.mockImplementation(() => new Promise(() => {}));
    renderMap();
    expect(panel()!.getAttribute('data-state')).toBe('loading');
    expect(within(panel()!).queryByRole('heading')).toBeNull();
  });

  it('lists the Pins of the Person once they load', async () => {
    setUrl(OWNER.id);
    renderMap();
    await within(panel()!).findByText('Example Place');
    within(panel()!).getByText('Other Place');
    expect(personRoute).toHaveBeenCalledExactlyOnceWith(
      `/data/people/${OWNER.id}/pins`
    );
  });

  it('says the Person is not in the tree for an id that fails validation, and sends no request', () => {
    setUrl('nope');
    renderMap();
    within(panel()!).getByText("This person isn't in the tree.");
    expect(personRoute).not.toHaveBeenCalled();
  });

  it('says the Person is not in the tree on a 404', async () => {
    setUrl(OWNER.id);
    personRoute.mockImplementation(() =>
      Promise.resolve(new Response(null, { status: 404 }))
    );
    renderMap();
    expect(
      await within(panel()!).findByText("This person isn't in the tree.")
    ).toBeVisible();
  });

  it('shows the failed view, and asks again on "Try again"', async () => {
    setUrl(OWNER.id);
    personRoute.mockImplementationOnce(() =>
      Promise.resolve(new Response(null, { status: 401 }))
    );
    renderMap();
    fireEvent.click(
      await within(panel()!).findByRole('button', { name: 'Try again' })
    );
    await within(panel()!).findByText('Example Place');
    expect(personRoute).toHaveBeenCalledTimes(2);
  });

  it('removes the param on Close', async () => {
    setUrl(OWNER.id);
    renderMap();
    await within(panel()!).findByText('Example Place');
    fireEvent.click(within(panel()!).getByRole('button', { name: 'Close' }));
    expect(panel()).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('swaps to another Person when a name of a popup is pressed', async () => {
    setUrl(OWNER.id);
    await openPopup(PINS[1]);
    fireEvent.click(await screen.findByRole('button', { name: 'Jan Rossouw' }));
    expect(window.location.search).toBe(`?person=${PINS[1].personId}`);
    expect(personRoute).toHaveBeenCalledWith(
      `/data/people/${PINS[1].personId}/pins`
    );
  });

  // The "person search" describe above holds the phone tests; here the viewport is a desktop.
  const pickOf = (person: { id: string }, kind = 'person') =>
    act(() => {
      lastShell().search.onPick({ id: person.id, kind }, MAP);
    });

  it('opens the panel for a pick, with the name in the header before the route answers', async () => {
    personRoute.mockImplementation(() => new Promise(() => {}));
    renderMap();
    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });
    pickOf(OWNER);
    expect(window.location.search).toBe(`?person=${OWNER.id}`);
    expect(
      within(panel()!).getByRole('heading', { name: 'Jan Rossouw' })
    ).toBeVisible();
  });

  it('swaps the panel for a pick of another Person', async () => {
    setUrl(OWNER.id);
    renderMap();
    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });
    pickOf(PEOPLE[1]);
    expect(window.location.search).toBe(`?person=${PEOPLE[1].id}`);
    expect(personRoute).toHaveBeenCalledWith(
      `/data/people/${PEOPLE[1].id}/pins`
    );
  });

  it('keeps the Person for a Place pick', async () => {
    setUrl(OWNER.id);
    placesStub.mockResolvedValue(
      Response.json([
        {
          id: PINS[0].placeId,
          latitude: -33.9,
          longitude: 18.4,
          names: [{ name: 'Rietfontein' }],
          precision: 'farm',
          version: 1,
        },
      ])
    );
    renderMap();
    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });
    pickOf({ id: PINS[0].placeId }, 'place');
    expect(window.location.search).toBe(`?person=${OWNER.id}`);
  });

  it('shows no toast for a Person with no Pins, and the panel opens', async () => {
    fetchStub.mockImplementation((url: string) =>
      url === '/data/pins'
        ? Promise.resolve(treeOf([PINS[0]]))
        : personRoute(url)
    );
    renderMap();
    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });
    pickOf(PEOPLE[1]);
    expect(screen.queryByRole('status')).toBeNull();
    expect(window.location.search).toBe(`?person=${PEOPLE[1].id}`);
  });

  // PIN-10, EXP-04
  it('sends the search pick of a Person with only Unmapped pins to the ocean group', async () => {
    fetchStub.mockImplementation((url: string) =>
      url === '/data/pins'
        ? Promise.resolve(
            Response.json({
              pins: [PINS[0]],
              unmapped: [
                {
                  date1: '1850',
                  eventType: 'birth',
                  id: '01900000-0000-7000-b000-0000000000f2',
                  personId: PEOPLE[1].id,
                  qualifier: 'EXACT',
                  span: {
                    validFrom: toDay('1850-01-01'),
                    validTo: toDay('1851-01-01'),
                  },
                },
              ],
            })
          )
        : personRoute(url)
    );
    renderMap();
    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });

    let result: { move?: { position?: number[]; zoom?: number } } = {};

    act(() => {
      result = lastShell().search.onPick(
        { id: PEOPLE[1].id, kind: 'person' },
        MAP
      );
    });

    expect(result.move).toMatchObject({ position: [16.5, -34.5], zoom: 6 });
  });

  it('opens the panel and shows the filters toast when the filters hide the Pins', async () => {
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    act(() =>
      lastShell().filters.onChange({ ...NO_FILTERS, person: idOf(PEOPLE[1]) })
    );
    pickOf(OWNER);
    expect(window.location.search).toBe(`?person=${OWNER.id}`);
    expect(screen.getByRole('status').textContent).toContain(
      'Your filters hide the pins of Jan Rossouw.'
    );
    screen.getByRole('button', { name: 'Clear filters' });
  });

  it('sets the param under a form, and shows the panel after the form closes', async () => {
    addPin.mockReturnValue({ panel: () => <p>The form</p> });

    const { rerender } = renderMap();

    await waitFor(() => {
      expect(lastShell().search.disabled).toBe(false);
    });
    pickOf(OWNER);
    screen.getByText('The form');
    expect(window.location.search).toBe(`?person=${OWNER.id}`);
    addPin.mockReturnValue({});
    rerender(
      <QueryProvider>
        <MapWithPins {...props} />
      </QueryProvider>
    );
    expect(panel()).not.toBeNull();
  });

  it('shows a form of the add-pin hook over the panel, and the panel again after it', async () => {
    setUrl(OWNER.id);
    addPin.mockReturnValue({ panel: () => <p>The form</p> });

    const { rerender } = renderMap();

    expect(panel()).toBeNull();
    screen.getByText('The form');
    addPin.mockReturnValue({});
    rerender(
      <QueryProvider>
        <MapWithPins {...props} />
      </QueryProvider>
    );
    expect(panel()).not.toBeNull();
    expect(window.location.search).toBe(`?person=${OWNER.id}`);
  });

  it('moves the map, and opens the popup when the move ends, on a click of a Pin row', async () => {
    setUrl(OWNER.id);
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    await within(panel()!).findByText('Example Place');
    fireEvent.click(within(panel()!).getAllByRole('button')[1]);

    const [[move]] = shellMap.moveTo.mock.calls;

    expect(move.position).toEqual([18.4, -33.9]);
    expect(move.day).toBe(toDay('1840-01-01'));
    act(() => move.onEnd());
    expect(lastShell().pin.open.id).toBe(PINS[0].id);
    expect(panel()).not.toBeNull();
  });

  it('moves the map and says that the filters hide the Pins, when they hide the Pin of the row', async () => {
    setUrl(OWNER.id);
    renderMap();
    await waitFor(() => {
      expect(captions()).toBe(LOADED);
    });
    act(() =>
      lastShell().filters.onChange({
        ...NO_FILTERS,
        person: idOf(PEOPLE[1]),
      })
    );
    await within(panel()!).findByText('Example Place');
    fireEvent.click(within(panel()!).getAllByRole('button')[1]);
    expect(shellMap.moveTo).toHaveBeenCalledOnce();
    expect((await screen.findByRole('status')).textContent).toContain(
      'Your filters hide the pins of Jan Rossouw.'
    );
    screen.getByRole('button', { name: 'Clear filters' });
  });

  it('moves nothing, and shows no message, for a Pin that starts after the last day', async () => {
    setUrl(OWNER.id);
    personRoute.mockImplementation(() =>
      Promise.resolve(
        Response.json({
          person: OWNER,
          pins: [
            {
              ...LISTED[0],
              date1: '2035',
              span: { validFrom: toDay('2035-01-01'), validTo: null },
            },
          ],
          unmapped: [],
        })
      )
    );
    renderMap();
    await within(panel()!).findByText('Example Place');
    fireEvent.click(within(panel()!).getAllByRole('button')[1]);
    expect(shellMap.moveTo).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  // EXP-05, NFR-05 (M3.4.10)
  describe('the sheet on a phone', () => {
    const desktop = window.matchMedia;
    const sheet = () => screen.queryByRole('dialog', { name: /./ });
    const heading = () => within(sheet()!).getByRole('heading');

    beforeEach(() => {
      window.matchMedia = (() => ({
        addEventListener: () => {},
        matches: true,
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia;
      popupForm.value = 'inline';
    });

    afterEach(() => {
      window.matchMedia = desktop;
    });

    it('draws no panel, and a closed sheet with no param', () => {
      renderMap();
      expect(panel()).toBeNull();
      expect(sheet()).toBeNull();
    });

    it('opens from the URL with the title "Person", then the name and the life dates', async () => {
      setUrl(OWNER.id);
      personRoute.mockImplementation(
        () =>
          new Promise(resolve =>
            setTimeout(
              () =>
                resolve(
                  Response.json({ person: OWNER, pins: LISTED, unmapped: [] })
                ),
              20
            )
          )
      );
      renderMap();
      expect(heading()).toHaveTextContent('Person');
      await within(sheet()!).findByText('Example Place');
      expect(heading()).toHaveTextContent('Jan Rossouw');
      within(sheet()!).getByText('1850 – 1910');
    });

    it('says that an unknown id is not in the tree', () => {
      setUrl('nope');
      renderMap();
      expect(heading()).toHaveTextContent('Person');
      within(sheet()!).getByText("This person isn't in the tree.");
    });

    it('shows the error and "Try again" on a failed load', async () => {
      setUrl(OWNER.id);
      personRoute.mockImplementationOnce(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      renderMap();
      fireEvent.click(
        await within(sheet()!).findByRole('button', { name: 'Try again' })
      );
      expect(await within(sheet()!).findByText('Example Place')).toBeVisible();
      expect(personRoute).toHaveBeenCalledTimes(2);
    });

    it('gives each row no "Edit"', async () => {
      setUrl(OWNER.id);
      addPin.mockReturnValue({});
      renderMap();
      await within(sheet()!).findByText('Example Place');
      expect(
        within(sheet()!).queryByRole('button', { name: /^Edit/ })
      ).toBeNull();
    });

    it('opens from the name of the popup, and the popup stays open after Close', async () => {
      await openPopup(PINS[0]);
      fireEvent.click(
        await screen.findByRole('button', { name: 'Jan Rossouw' })
      );
      expect(window.location.search).toBe(`?person=${OWNER.id}`);
      await within(sheet()!).findByText('Example Place');
      fireEvent.click(within(sheet()!).getByRole('button', { name: 'Close' }));
      expect(window.location.search).toBe('');
      expect(sheet()).toBeNull();
      expect(lastShell().pin.open.id).toBe(PINS[0].id);
    });

    it('closes the sheet and moves the map on a row tap', async () => {
      setUrl(OWNER.id);
      renderMap();
      await waitFor(() => {
        expect(captions()).toBe(LOADED);
      });
      await within(sheet()!).findByText('Example Place');
      fireEvent.click(
        within(sheet()!).getByRole('button', { name: /from 1840/ })
      );

      const [[move]] = shellMap.moveTo.mock.calls;

      expect(move.position).toEqual([18.4, -33.9]);
      expect(move.day).toBe(toDay('1840-01-01'));
      expect(window.location.search).toBe('');
      expect(sheet()).toBeNull();
      expect(shellMap.foldSheet).not.toHaveBeenCalled();
    });

    it('gives the filters toast and folds the date sheet for a row of a hidden Pin', async () => {
      setUrl(OWNER.id);
      renderMap();
      await waitFor(() => {
        expect(captions()).toBe(LOADED);
      });
      act(() =>
        lastShell().filters.onChange({
          ...NO_FILTERS,
          person: idOf(PEOPLE[1]),
        })
      );
      await within(sheet()!).findByText('Example Place');
      fireEvent.click(
        within(sheet()!).getByRole('button', { name: /from 1840/ })
      );
      expect((await screen.findByRole('status')).textContent).toContain(
        'Your filters hide the pins of Jan Rossouw.'
      );
      screen.getByRole('button', { name: 'Clear filters' });
      expect(shellMap.foldSheet).toHaveBeenCalledOnce();
    });

    it('opens from a search pick, and moves nothing', async () => {
      renderMap();
      await waitFor(() => {
        expect(lastShell().search.disabled).toBe(false);
      });
      pickOf(OWNER);
      expect(window.location.search).toBe(`?person=${OWNER.id}`);
      expect(heading()).toHaveTextContent('Jan Rossouw');
      expect(shellMap.moveTo).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).toBeNull();
    });

    // The browser closes the dialog on Esc and fires `close`.
    it('removes the param on Esc', async () => {
      setUrl(OWNER.id);
      renderMap();
      await within(sheet()!).findByText('Example Place');
      fireEvent(sheet()!, new Event('close'));
      expect(window.location.search).toBe('');
    });

    it('removes the param on a tap on the scrim', async () => {
      setUrl(OWNER.id);
      renderMap();
      await within(sheet()!).findByText('Example Place');
      fireEvent.click(sheet()!);
      expect(window.location.search).toBe('');
    });
  });

  // PIN-02, EXP-05
  describe('"Edit" on a row', () => {
    const edit = vi.fn();
    const rowEdits = () =>
      within(panel()!).getAllByRole('button', { name: /^Edit, / });
    // The "write" button starts the reload of each Pins query, as a Pin save does.
    const Writer = () => {
      const write = useWritePin();

      return (
        <button
          onClick={() => write(pinOf(4, '1845-01-01', '1855-01-01') as never)}
          type='button'>
          write
        </button>
      );
    };
    // A new element each time: React skips the render of the same element.
    const mapWithWriter = () => (
      <QueryProvider>
        <Writer />
        <MapWithPins {...props} />
      </QueryProvider>
    );
    const rerenderMap = (result: ReturnType<typeof renderMap>) =>
      result.rerender(mapWithWriter());
    const openForm = () =>
      // Like the real hook, "Edit" opens the form in the same update.
      edit.mockImplementation(() =>
        addPin.mockReturnValue({ edit, panel: () => <p>The form</p> })
      );
    const renderRows = async () => {
      setUrl(OWNER.id);
      addPin.mockReturnValue({ edit });
      edit.mockReset();
      openForm();

      const utils = render(mapWithWriter());

      await waitFor(() => {
        expect(captions()).toBe(LOADED);
      });
      await within(panel()!).findByText('Example Place');

      return utils;
    };

    it('opens the form with the Pin, moves the map as a row click does and opens no popup', async () => {
      await renderRows();
      act(() => lastShell().onOpenPin(PINS[1].id));
      fireEvent.click(rowEdits()[0]);

      expect(edit).toHaveBeenCalledExactlyOnceWith(PINS[0].id, PINS[0].placeId);
      expect(lastShell().pin).toBeUndefined();
      expect(shellMap.moveTo).toHaveBeenCalledOnce();

      const [[move]] = shellMap.moveTo.mock.calls;

      expect(move.position).toEqual([18.4, -33.9]);
      expect(move.day).toBe(toDay('1840-01-01'));
      expect(move).not.toHaveProperty('onEnd');
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('moves the map and shows no filters message for a Pin that the filters hide', async () => {
      await renderRows();
      act(() =>
        lastShell().filters.onChange({
          ...NO_FILTERS,
          person: idOf(PEOPLE[1]),
        })
      );
      fireEvent.click(rowEdits()[0]);

      expect(edit).toHaveBeenCalledOnce();
      expect(shellMap.moveTo).toHaveBeenCalledOnce();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('opens the form and moves nothing for a Pin dated 1640', async () => {
      setUrl(OWNER.id);
      addPin.mockReturnValue({ edit });
      edit.mockReset();
      personRoute.mockImplementation(() =>
        Promise.resolve(
          Response.json({
            person: OWNER,
            pins: [
              {
                ...LISTED[0],
                date1: '1640',
                date2: undefined,
                // A Point event before 1652 shows on no day.
                eventType: 'birth',
                qualifier: 'EXACT',
                span: { validFrom: toDay('1640-01-01'), validTo: null },
              },
            ],
            unmapped: [],
          })
        )
      );
      renderMap();
      await within(panel()!).findByText('Example Place');
      fireEvent.click(rowEdits()[0]);

      expect(edit).toHaveBeenCalledOnce();
      expect(shellMap.moveTo).not.toHaveBeenCalled();
    });

    // PIN-10
    it('shows the chain of a saved Place, and infers it for the other row, after a save', async () => {
      const unmappedOf = (id: number, eventType: string, year: number) => ({
        date1: String(year),
        eventType,
        id: `01900000-0000-7000-b000-0000000000f${id}`,
        personId: OWNER.id,
        qualifier: 'EXACT',
        span: {
          validFrom: toDay(`${year}-01-01`),
          validTo: toDay(`${year + 1}-01-01`),
        },
      });
      const baptism = unmappedOf(1, 'baptism', 1850);
      const death = unmappedOf(2, 'death', 1900);
      const answer = (rows: { pins: unknown[]; unmapped: unknown[] }) =>
        personRoute.mockImplementation(() =>
          Promise.resolve(Response.json({ person: OWNER, ...rows }))
        );

      answer({ pins: [], unmapped: [baptism, death] });
      setUrl(OWNER.id);
      addPin.mockReturnValue({ edit });
      edit.mockReset();
      openForm();

      const view = render(mapWithWriter());

      await waitFor(() => {
        expect(
          within(panel()!).getAllByText('No known place: shown off the coast')
        ).toHaveLength(2);
      });
      fireEvent.click(rowEdits()[0]);

      // The save gives the Baptism a Place, so the Death takes it.
      const place = {
        latitude: -33.9,
        longitude: 18.4,
        placeId: '01900000-0000-7000-a000-0000000000f1',
        placeName: 'Example Place',
      };

      answer({
        pins: [
          {
            ...baptism,
            ...place,
            chain: [polityPart('1652-01-01', null, 'Cape Colony')],
          },
          { ...death, ...place, chain: [], inferredFrom: baptism.id },
        ],
        unmapped: [],
      });
      fireEvent.click(screen.getByRole('button', { name: 'write' }));
      addPin.mockReturnValue({ edit });
      rerenderMap(view);

      await within(panel()!).findByText('Cape Colony');
      within(panel()!).getByText('Place inferred from Baptism, in 1850');
      expect(within(panel()!).queryByText(/No known place/)).toBeNull();
    });

    it('gives a phone no "Edit"', async () => {
      setUrl(OWNER.id);
      addPin.mockReturnValue({});
      renderMap();
      await within(panel()!).findByText('Example Place');
      expect(
        within(panel()!).queryByRole('button', { name: /^Edit, / })
      ).toBeNull();
    });

    it('puts the focus on "Edit" of the same row after the form closes', async () => {
      const result = await renderRows();

      fireEvent.click(rowEdits()[1]);
      expect(panel()).toBeNull();
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      await waitFor(() => {
        expect(rowEdits()[1]).toHaveFocus();
      });
    });

    it('puts the focus on Close when the panel is of another Person', async () => {
      const result = await renderRows();

      fireEvent.click(rowEdits()[0]);
      pickOf(PEOPLE[1]);
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      await within(panel()!).findByText('Example Place');
      await waitFor(() => {
        expect(
          within(panel()!).getByRole('button', { name: 'Close' })
        ).toHaveFocus();
      });
    });

    it('leaves the focus alone for a form that the popup opened', async () => {
      const result = await renderRows();

      fireEvent.click(rowEdits()[0]);
      act(() => lastShell().onOpenPin(PINS[0].id));
      fireEvent.click(
        await within(await screen.findByRole('dialog')).findByRole('button', {
          name: 'Edit',
        })
      );
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      await within(panel()!).findByText('Example Place');
      expect(document.body).toHaveFocus();
    });

    it('leaves the focus alone when an add form opens while the list reloads', async () => {
      const result = await renderRows();
      const third = { ...LISTED[0], id: PINS[2].id, placeName: 'Third Place' };
      let release = () => {};

      personRoute.mockImplementationOnce(
        () =>
          new Promise(resolve => {
            release = () =>
              resolve(
                Response.json({
                  person: OWNER,
                  pins: [...LISTED, third],
                  unmapped: [],
                })
              );
          })
      );
      fireEvent.click(rowEdits()[1]);
      fireEvent.click(screen.getByText('write'));
      await waitFor(() => {
        expect(personRoute).toHaveBeenCalledTimes(2);
      });

      // The form of the row closes, then an add form opens and closes while the list loads.
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      addPin.mockReturnValue({ edit, panel: () => <p>The add form</p> });
      rerenderMap(result);
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      act(() => release());
      await within(panel()!).findByText('Third Place');
      expect(document.body).toHaveFocus();
    });

    it('leaves the focus alone when the Person goes away while the form is open', async () => {
      const result = await renderRows();

      fireEvent.click(rowEdits()[0]);
      window.history.replaceState(null, '', '/');
      rerenderMap(result);
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      setUrl(OWNER.id);
      rerenderMap(result);
      await within(panel()!).findByText('Example Place');
      expect(document.body).toHaveFocus();
    });

    it('leaves the focus alone when the list of the other Person fails to load', async () => {
      const result = await renderRows();

      fireEvent.click(rowEdits()[0]);
      personRoute.mockImplementationOnce(() =>
        Promise.resolve(new Response(null, { status: 401 }))
      );
      pickOf(PEOPLE[1]);
      addPin.mockReturnValue({ edit });
      rerenderMap(result);
      await within(panel()!).findByRole('button', { name: 'Try again' });
      pickOf(OWNER);
      await within(panel()!).findByText('Example Place');
      expect(document.body).toHaveFocus();
    });

    it('waits for the first load of the Pins before the focus moves', async () => {
      let release = () => {};

      fetchStub.mockImplementation((url: string) => {
        if (url === '/data/pins') {
          return new Promise(resolve => {
            release = () => resolve(treeOf(PINS));
          });
        }

        return url.startsWith('/data/people/')
          ? personRoute(url)
          : Promise.resolve(Response.json(DETAILS));
      });
      setUrl(OWNER.id);
      addPin.mockReturnValue({ edit });
      edit.mockReset();
      openForm();

      const utils = render(mapWithWriter());

      await within(panel()!).findByText('Example Place');
      fireEvent.click(rowEdits()[0]);
      addPin.mockReturnValue({ edit });
      rerenderMap(utils);
      await within(panel()!).findByText('Example Place');
      expect(document.body).toHaveFocus();
      act(() => release());
      await waitFor(() => {
        expect(rowEdits()[0]).toHaveFocus();
      });
    });
  });

  it('shows no button for a Pin that the map cannot show', async () => {
    setUrl(OWNER.id);
    personRoute.mockImplementation(() =>
      Promise.resolve(
        Response.json({
          person: OWNER,
          pins: [{ ...LISTED[0], latitude: 10, longitude: 10 }],
          unmapped: [],
        })
      )
    );
    renderMap();
    await within(panel()!).findByText('Example Place');
    // The row has a reason, so it has no button: only "Close" is left.
    expect(within(panel()!).getAllByRole('button')).toHaveLength(1);
    expect(shellMap.moveTo).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
