import type { ComponentProps, ReactNode, Ref } from 'react';

import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useCallback, useState } from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import type { ResultGroup } from '@ks/app/components/overlays/types';
import type {
  FilterPeople,
  Layer,
  MapHandle,
  SearchMap,
  SearchMove,
} from '@ks/features/map/types';
import type { Day, Source } from '@ks/lib/domain/boundaries/types.ts';
import type { PinFilters } from '@ks/lib/domain/pins/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { dataOf, version } from '@ks/__tests__/boundary-data';
import { stubPhone } from '@ks/__tests__/dom-stand-ins';
import { escapeCalls } from '@ks/__tests__/escape-calls';
import { personResult } from '@ks/lib/design/samples.mts';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { boundaryCoverage } from '@ks/lib/domain/map/coverage.mts';
import { boundaryFile } from '@ks/lib/domain/map/features.mts';
import { dayOf, yearOf } from '@ks/lib/domain/map/map-date.mts';
import { ALL_EVENTS, NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';

const mapView = vi.hoisted(() => vi.fn());
const handle = vi.hoisted(() => ({
  centreOn: vi.fn(),
  fit: vi.fn(),
  reload: vi.fn(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

vi.mock('@ks/features/map/components/MapView', async () => {
  const { useImperativeHandle } = await import('react');

  return {
    MapView: (props: {
      handle: Ref<MapHandle>;
      mapDay: number;
      visible: Record<string, boolean>;
    }) => {
      mapView(props);
      useImperativeHandle(props.handle, () => handle);

      return <div data-testid='map-view' />;
    },
  };
});

import { squareLookup } from '@ks/features/map/__tests__/square-lookup';
import { testLayer } from '@ks/features/map/__tests__/test-layer';
import { clearFilters } from '@ks/features/map/components/__tests__/button-steps';
import { expectTabsShareBody } from '@ks/features/map/components/__tests__/tab-links';
import {
  focusDate,
  focusPanel,
  MapShell,
} from '@ks/features/map/components/MapShell';
import { areaLayer } from '@ks/features/map/layers/areas';
import { DISTRICT_ROW, districtLayer } from '@ks/features/map/layers/districts';
import { halosLayer } from '@ks/features/map/layers/halos';
import { PINS_LAYER_ID, pinsLayer } from '@ks/features/map/layers/pins';
import { polityLayer } from '@ks/features/map/layers/polities';

const sources: Source[] = [
  {
    attribution: 'Made with Natural Earth',
    author: 'a',
    dateChecked: '2026-10-19',
    id: 'one',
    layer: 'Polities',
    licence: 'Public domain',
    licenceLink: 'https://example.com',
    title: 'Natural Earth admin-1',
  },
];

const coverage = [{ validFrom: toDay('1994-04-27'), validTo: null }];
const layers: Layer[] = [polityLayer];

const onSignOut = vi.fn(() => Promise.resolve());
const account = { email: 'a@example.test', initial: 'A', onSignOut };

const mapShell = (props: Partial<ComponentProps<typeof MapShell>> = {}) => (
  <MapShell
    {...account}
    coverage={coverage}
    layers={layers}
    sources={sources}
    {...props}
  />
);

const renderMapShell = (props: Partial<ComponentProps<typeof MapShell>> = {}) =>
  render(mapShell(props));

const lastProps = () => mapView.mock.calls.at(-1)?.[0];

// A synthetic square around 28° E, 26° S that holds a Polity from 100 days before today until now and after.
const LOOKUP = squareLookup(asDay(dayOf(new Date()) - 100), null);

type Box = { bottom: number; left: number; right: number; top: number };

const DESKTOP_BOX: Box = { bottom: 600, left: 368, right: 976, top: 88 };
const PHONE_BOX: Box = { bottom: 692, left: 16, right: 374, top: 144 };
const LAYOUT_BOX: Box = { bottom: 844, left: 0, right: 1000, top: 0 };
let overlayBox = DESKTOP_BOX;

// jsdom measures no box and has no `ResizeObserver`: the layout is 1000 × 844, and a test moves the overlay box.
const observer = vi.fn(
  class {
    disconnect = vi.fn();
    observe = vi.fn();
  }
);
const notify = () => {
  for (const [callback] of observer.mock.calls as unknown as [() => void][]) {
    callback();
  }
};

const rectOf = ({ bottom, left, right, top }: Box) =>
  ({
    bottom,
    height: bottom - top,
    left,
    right,
    top,
    width: right - left,
  }) as DOMRect;

beforeEach(() => {
  observer.mockClear();
  overlayBox = DESKTOP_BOX;
  vi.stubGlobal('ResizeObserver', observer);
  /* eslint-disable no-restricted-syntax -- the stand-in reads `this`, which an arrow function cannot */
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      return rectOf(this.dataset.slot === 'overlay' ? overlayBox : LAYOUT_BOX);
    }
  );
  /* eslint-enable no-restricted-syntax */
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// The gaps between each edge of the overlay box and the layout.
const gapsOf = ({ bottom, left, right, top }: Box) => ({
  bottom: LAYOUT_BOX.bottom - bottom,
  left,
  right: LAYOUT_BOX.right - right,
  top,
});

// NFR-03
it('opens the Sources dialog from the account menu', () => {
  renderMapShell();

  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(screen.getByText('Signed in as').parentElement?.textContent).toContain(
    'a@example.test'
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(
    screen.getByRole('menuitem', { name: 'Sources and attributions' })
  );
  expect(screen.getByRole('dialog').hasAttribute('open')).toBe(true);
});

// NFR-03
it('signs out from the account menu', () => {
  renderMapShell();

  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
  expect(onSignOut).toHaveBeenCalledOnce();
});

it('shows the map for today with the Polities on', () => {
  renderMapShell();

  screen.getByTestId('map-view');
  expect(lastProps()).toMatchObject({
    layers,
    mapDay: dayOf(new Date()),
    padding: gapsOf(DESKTOP_BOX),
    visible: { [polityLayer.id]: true },
  });
  expect(
    mapView.mock.calls.every(([props]) => props.padding !== undefined)
  ).toBe(true);
});

// NFR-02
it('tells the map to fetch the boundary file in the page', () => {
  renderMapShell();

  expect(lastProps().pageFetched).toEqual(['polities']);
});

// NFR-05
it('moves the map padding with the overlay box', () => {
  renderMapShell();

  const next = { bottom: 560, left: 368, right: 960, top: 100 };

  overlayBox = next;
  act(notify);
  expect(lastProps().padding).toEqual(gapsOf(next));
});

// MAP-01
describe('the zoom card', () => {
  const renderShell = () => renderMapShell();

  it('drives the map from its three buttons', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fit South Africa' }));
    expect(handle.zoomIn).toHaveBeenCalledOnce();
    expect(handle.zoomOut).toHaveBeenCalledOnce();
    expect(handle.fit).toHaveBeenCalledOnce();
  });

  it('disables Zoom out and Zoom in at the limits the map reports', () => {
    renderShell();
    act(() => lastProps().onZoomLimits({ atMax: false, atMin: true }));
    expect(screen.getByRole('button', { name: 'Zoom out' }).ariaDisabled).toBe(
      'true'
    );
    expect(
      screen
        .getByRole('button', { name: 'Zoom in' })
        .hasAttribute('aria-disabled')
    ).toBe(false);
    act(() => lastProps().onZoomLimits({ atMax: true, atMin: false }));
    expect(screen.getByRole('button', { name: 'Zoom in' }).ariaDisabled).toBe(
      'true'
    );
  });

  it('shows no card on a phone', () => {
    const desktop = stubPhone();

    renderShell();
    desktop();
    expect(screen.queryByRole('button', { name: 'Zoom in' })).toBeNull();
  });
});

// MAP-05
it('mounts the Panel "Layers" with one tab, the two groups and the legend', () => {
  renderMapShell({ layers: [polityLayer, pinsLayer([])] });

  const panel = screen.getByRole('complementary', {
    name: 'Layers and filters',
  });

  expect(
    within(panel)
      .getAllByRole('tab')
      .map(tab => tab.textContent)
  ).toEqual(['Layers']);
  expect(
    within(panel)
      .getAllByRole('group')
      .map(group => group.getAttribute('aria-labelledby'))
  ).toHaveLength(2);
  within(within(panel).getByRole('group', { name: 'Boundaries' })).getByRole(
    'checkbox',
    { name: 'Polities' }
  );
  within(within(panel).getByRole('group', { name: 'Pins' })).getByRole(
    'checkbox',
    { name: 'Pins' }
  );
  within(panel).getByRole('heading', { name: 'Reading the map' });
  within(panel).getByText('Contested claim');
  // PIN-10: the live legend names the ring of an inferred Place, then the ocean group
  within(panel).getByText('Inferred place');
  within(panel).getByText('No known place');
});

// EXP-02
it('puts the checked "Uncertainty halos" row under the Pins row, and the legend row in the panel', () => {
  const pins = pinsLayer([]);

  renderMapShell({ layers: [polityLayer, pins, halosLayer(pins.single)] });

  const panel = screen.getByRole('complementary', {
    name: 'Layers and filters',
  });
  const group = within(panel).getByRole('group', { name: 'Pins' });
  const rows = within(group).getAllByRole('checkbox');

  expect(
    rows.map(row => row.getAttribute('aria-label') ?? row.id)
  ).toHaveLength(2);
  expect(
    (
      within(group).getByRole('checkbox', { name: 'Pins' }) as HTMLInputElement
    ).compareDocumentPosition(
      within(group).getByRole('checkbox', { name: 'Uncertainty halos' })
    )
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(
    (
      within(group).getByRole('checkbox', {
        name: 'Uncertainty halos',
      }) as HTMLInputElement
    ).checked
  ).toBe(true);
  within(group).getByText('Larger when a date is less sure');
  within(panel).getByText('Uncertain date (ABT, BEF, AFT…)');
  expect(lastProps().visible).toMatchObject({ halos: true, pins: true });
});

// EXP-03
describe('the Filters tab', () => {
  const today = dayOf(new Date());
  const JAN = '01900000-0000-7000-9000-000000000001';
  const PEOPLE: FilterPeople = {
    branchChoices: [
      { label: 'Choose a person', value: '' },
      { label: 'Rossouw, Jan (1850–1910)', value: JAN },
    ],
    branchDisabled: false,
    choices: [
      { label: 'Anyone', value: '' },
      { label: 'Rossouw, Jan (1850–1910)', value: JAN },
    ],
    disabled: false,
    helper: 'Matches spelling variants too',
  };
  const Filtered = ({
    nearest,
    people,
    start = ALL_EVENTS,
    visibleLayers = [polityLayer, pinsLayer([])],
  }: {
    nearest?: (day: Day, lastDay: Day) => Day | undefined;
    people?: FilterPeople;
    start?: PinFilters['events'];
    visibleLayers?: Layer[];
  }) => {
    const [value, setValue] = useState<PinFilters>({
      ...NO_FILTERS,
      events: start,
    });

    return (
      <MapShell
        {...account}
        coverage={coverage}
        filters={{ nearest, onChange: setValue, people, value }}
        layers={visibleLayers}
        sources={sources}
      />
    );
  };
  const openFilters = () =>
    fireEvent.click(screen.getByRole('tab', { name: /^Filters/ }));
  const chip = (name: string) => screen.getByRole('button', { name });

  it('opens on Layers, with the tabs Layers and Filters and no badge', () => {
    render(<Filtered />);

    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual([
      'Layers',
      'Filters',
    ]);
    expect(
      screen.getByRole('tab', { name: 'Layers' }).getAttribute('aria-selected')
    ).toBe('true');
    screen.getByRole('group', { name: 'Boundaries' });
  });

  it('shows each Event type chip on and no other field', () => {
    render(<Filtered />);
    openFilters();

    const group = screen.getByRole('group', { name: 'Event type' });
    const chips = within(group).getAllByRole('button');

    expect(chips).toHaveLength(EVENT_TYPES.length);
    expect(
      chips.every(each => each.getAttribute('aria-pressed') === 'true')
    ).toBe(true);
    for (const label of ['Person', 'Surname', 'Branch']) {
      expect(screen.queryByLabelText(label)).toBeNull();
    }

    expect(screen.queryByRole('group', { name: 'Boundaries' })).toBeNull();
    screen.getByRole('button', { name: 'Clear filters' });
  });

  it('shows the badge 1 when a chip is off, and "Clear filters" turns each chip on', () => {
    render(<Filtered />);
    openFilters();
    fireEvent.click(chip('Birth'));
    expect(chip('Birth').getAttribute('aria-pressed')).toBe('false');
    expect(chip('Death').getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByRole('tab', { name: 'Filters, 1 active' }).textContent
    ).toBe('Filters1');

    fireEvent.click(chip('Birth'));
    expect(chip('Birth').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip('Birth'));
    expect(clearFilters()).toBe('Filters');
    expect(chip('Birth').getAttribute('aria-pressed')).toBe('true');
  });

  // EXP-03
  it('shows Person and Surname with the people, in the order of the fields', () => {
    render(<Filtered people={PEOPLE} />);
    openFilters();

    const person = screen.getByLabelText('Person') as HTMLSelectElement;

    expect([...person.options].map(option => option.textContent)).toEqual([
      'Anyone',
      'Rossouw, Jan (1850–1910)',
    ]);
    expect(person.disabled).toBe(false);
    expect(
      (screen.getByLabelText('Surname') as HTMLInputElement).disabled
    ).toBe(false);
    screen.getByText('Matches spelling variants too');
  });

  // EXP-03
  it('counts Person and Surname in the badge, and "Clear filters" clears them', () => {
    render(<Filtered people={PEOPLE} />);
    openFilters();
    const pick = (value: string) =>
      fireEvent.change(screen.getByLabelText('Person'), { target: { value } });

    pick(JAN);
    pick('');
    expect(screen.getByRole('tab', { name: 'Filters' }).textContent).toBe(
      'Filters'
    );
    pick(JAN);
    fireEvent.change(screen.getByLabelText('Surname'), {
      target: { value: 'Rossouw' },
    });
    fireEvent.keyDown(screen.getByLabelText('Surname'), { key: 'Enter' });
    screen.getByRole('tab', { name: 'Filters, 2 active' });
    screen.getByRole('button', { name: 'Remove Rossouw' });
    expect((screen.getByLabelText('Person') as HTMLSelectElement).value).toBe(
      JAN
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect((screen.getByLabelText('Person') as HTMLSelectElement).value).toBe(
      ''
    );
    expect(screen.queryByRole('button', { name: 'Remove Rossouw' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Filters' }).textContent).toBe(
      'Filters'
    );
  });

  // EXP-03
  it('disables Person and Surname while the people load or failed', () => {
    render(<Filtered people={{ ...PEOPLE, disabled: true }} />);
    openFilters();

    expect(
      (screen.getByLabelText('Person') as HTMLSelectElement).disabled
    ).toBe(true);
    expect(
      (screen.getByLabelText('Surname') as HTMLInputElement).disabled
    ).toBe(true);
  });

  describe('Branch', () => {
    const branch = () => screen.getByLabelText('Branch') as HTMLSelectElement;
    const direction = (value: string) =>
      fireEvent.change(branch(), { target: { value } });
    const second = (label: string) =>
      screen.getByLabelText(label) as HTMLSelectElement;

    // EXP-03
    it('offers Everyone, Ancestors of… and Descendants of…, with no second field at first', () => {
      render(<Filtered people={PEOPLE} />);
      openFilters();

      expect([...branch().options].map(option => option.textContent)).toEqual([
        'Everyone',
        'Ancestors of…',
        'Descendants of…',
      ]);
      expect(screen.queryByLabelText('Ancestors of')).toBeNull();
      expect(screen.queryByLabelText('Descendants of')).toBeNull();
    });

    // EXP-03 (D2)
    it('shows the second field with its label, and counts Branch only with a Person', () => {
      render(<Filtered people={PEOPLE} />);
      openFilters();
      direction('descendants');

      expect(
        [...second('Descendants of').options].map(o => o.textContent)
      ).toEqual(['Choose a person', 'Rossouw, Jan (1850–1910)']);
      expect(screen.getByRole('tab', { name: 'Filters' }).textContent).toBe(
        'Filters'
      );
      fireEvent.change(second('Descendants of'), { target: { value: JAN } });
      screen.getByRole('tab', { name: 'Filters, 1 active' });
    });

    // EXP-03 (D3)
    it('keeps the Person on a change of direction and clears it on Everyone', () => {
      render(<Filtered people={PEOPLE} />);
      openFilters();
      direction('descendants');
      fireEvent.change(second('Descendants of'), { target: { value: JAN } });
      direction('ancestors');
      expect(second('Ancestors of').value).toBe(JAN);
      direction('');
      expect(screen.queryByLabelText('Ancestors of')).toBeNull();
      direction('descendants');
      expect(second('Descendants of').value).toBe('');
    });

    // EXP-03
    it('puts Branch back to Everyone with "Clear filters", and drops the second field', () => {
      render(<Filtered people={PEOPLE} />);
      openFilters();
      direction('ancestors');
      fireEvent.change(second('Ancestors of'), { target: { value: JAN } });
      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

      expect(branch().value).toBe('');
      expect(screen.queryByLabelText('Ancestors of')).toBeNull();
    });

    // EXP-03 (D4)
    it('disables Branch and its second field while the people or the links are not ready', () => {
      render(<Filtered people={{ ...PEOPLE, branchDisabled: true }} />);
      openFilters();
      expect(branch().disabled).toBe(true);
      expect(
        (screen.getByLabelText('Person') as HTMLSelectElement).disabled
      ).toBe(false);
    });

    // EXP-03
    it('ignores a value that is no direction', () => {
      render(<Filtered people={PEOPLE} />);
      openFilters();
      direction('descendants');
      fireEvent.change(second('Descendants of'), { target: { value: 'x' } });
      expect(second('Descendants of').value).toBe('');
    });

    // NFR-01 (D6)
    it('marks filter-change in each filter change and gives MapView the value', () => {
      const mark = vi.spyOn(performance, 'mark');

      render(<Filtered people={PEOPLE} />);
      openFilters();
      direction('ancestors');

      expect(mark).toHaveBeenCalledWith('filter-change');
      expect(lastProps().filterValue).toMatchObject({ branch: 'ancestors' });
    });
  });

  // EXP-03
  it('puts the badge on the Filters tab only, and links both tabs to the body', () => {
    render(<Filtered />);
    openFilters();
    fireEvent.click(chip('Birth'));

    expect(screen.getByRole('tab', { name: 'Layers' }).textContent).toBe(
      'Layers'
    );

    expectTabsShareBody();
  });

  // EXP-03
  it('clears the second field of Branch when the user picks "Choose a person"', () => {
    render(<Filtered people={PEOPLE} />);
    openFilters();
    fireEvent.change(screen.getByLabelText('Branch'), {
      target: { value: 'ancestors' },
    });
    fireEvent.change(screen.getByLabelText('Ancestors of'), {
      target: { value: JAN },
    });
    expect(lastProps().filterValue).toMatchObject({ branchPerson: JAN });
    fireEvent.change(screen.getByLabelText('Ancestors of'), {
      target: { value: '' },
    });
    expect(lastProps().filterValue).toMatchObject({
      branch: 'ancestors',
      branchPerson: '',
    });
  });

  it('goes back to the Layers tab', () => {
    render(<Filtered />);
    openFilters();
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));
    screen.getByRole('group', { name: 'Boundaries' });
    screen.getByRole('heading', { name: 'Reading the map' });
    expect(screen.queryByRole('group', { name: 'Event type' })).toBeNull();
  });

  describe('the "No pins in {year}" notice', () => {
    const year = yearOf(asDay(today));
    const notice = () => screen.queryByText(`No pins in ${year}`);

    it('names the tree and offers "Jump to" when no filter is active', () => {
      render(<Filtered nearest={() => asDay(today - 800)} />);
      screen.getByText(`No pins in ${year}`);
      screen.getByText('Nobody in your tree is pinned to this date.');
      screen.getByRole('button', {
        name: `Jump to ${yearOf(asDay(today - 800))}`,
      });
      expect(
        screen.queryByRole('button', { name: 'Clear filters' })
      ).toBeNull();
    });

    // D8
    it('names the filters and offers "Jump to" and "Clear filters" when a filter is active', () => {
      render(
        <Filtered
          nearest={() => asDay(today - 800)}
          start={ALL_EVENTS.filter(event => event !== 'birth')}
        />
      );
      screen.getByText('Nobody in your filters is pinned to this date.');
      screen.getByRole('button', { name: /^Jump to / });
      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(
        screen.queryByText('Nobody in your filters is pinned to this date.')
      ).toBeNull();
      screen.getByText('Nobody in your tree is pinned to this date.');
    });

    it('moves the Map date to the nearest day on "Jump to"', () => {
      render(<Filtered nearest={() => asDay(today - 800)} />);
      fireEvent.click(screen.getByRole('button', { name: /^Jump to / }));
      expect(lastProps().mapDay).toBe(today - 800);
    });

    // D8
    it('offers "Clear filters" only when no kept Pin shows on any day', () => {
      render(
        <Filtered
          nearest={() => undefined}
          start={ALL_EVENTS.filter(event => event !== 'birth')}
        />
      );
      screen.getByText(`No pins in ${year}`);
      expect(screen.queryByRole('button', { name: /^Jump to / })).toBeNull();
      screen.getByRole('button', { name: 'Clear filters' });
    });

    it('has no action when no filter is active and no day shows a Pin', () => {
      render(<Filtered nearest={() => undefined} />);
      screen.getByText(`No pins in ${year}`);
      expect(screen.queryByRole('button', { name: /^Jump to / })).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'Clear filters' })
      ).toBeNull();
    });

    it('gives `nearest` the Map date and the last day of the slider', () => {
      const nearest = vi.fn((day: Day) => day);

      render(<Filtered nearest={nearest} />);
      expect(nearest).toHaveBeenCalledWith(today, today);
    });

    it('shows no notice when a Pin shows on the Map date', () => {
      render(<Filtered nearest={day => day} />);
      expect(notice()).toBeNull();
    });

    it('shows no notice before a Pin has loaded', () => {
      render(<Filtered />);
      expect(notice()).toBeNull();
    });

    // D9
    it('shows no notice when the Pins row is off', () => {
      render(<Filtered nearest={() => asDay(today - 800)} />);
      expect(notice()).not.toBeNull();
      fireEvent.click(screen.getByRole('checkbox', { name: 'Pins' }));
      expect(notice()).toBeNull();
    });

    // MAP-03
    it('closes the card, keeps it away on a filter change and a new Map date, and focuses the slider', () => {
      render(
        <Filtered
          nearest={() => asDay(today - 800)}
          start={ALL_EVENTS.filter(event => event !== 'birth')}
        />
      );
      screen.getByText('0 of 0 shown on this date');
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(notice()).toBeNull();
      expect(screen.getByRole('slider', { name: 'Map date' })).toHaveFocus();
      screen.getByText('0 of 0 shown on this date');
      openFilters();
      fireEvent.click(chip('Birth'));
      expect(notice()).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(notice()).toBeNull();
      expect(screen.queryByText(`No pins in ${year - 1}`)).toBeNull();
    });

    // D9
    it('shows the borders notice only when no border covers the Map date', () => {
      render(
        <MapShell
          {...account}
          coverage={[
            { validFrom: asDay(today - 900), validTo: asDay(today - 800) },
          ]}
          filters={{
            nearest: () => asDay(today - 800),
            onChange: vi.fn(),
            value: NO_FILTERS,
          }}
          layers={[polityLayer, pinsLayer([])]}
          sources={sources}
        />
      );
      screen.getByText(/^No borders are mapped for/);
      expect(notice()).toBeNull();
    });
  });
});

// EXP-01
describe('the Event window field', () => {
  const onChange = vi.fn();
  const renderField = () =>
    render(
      <MapShell
        {...account}
        coverage={coverage}
        eventWindow={{ onChange, value: 5 }}
        layers={[polityLayer, pinsLayer([])]}
        sources={sources}
      />
    );

  beforeEach(() => {
    onChange.mockClear();
    performance.clearMarks('event-window-change');
  });

  it('ends the Pins group of the panel, with the value selected', () => {
    renderField();

    const group = within(
      screen.getByRole('complementary', { name: 'Layers and filters' })
    ).getByRole('group', { name: 'Pins' });

    expect(
      (within(group).getByRole('radio', { name: '5' }) as HTMLInputElement)
        .checked
    ).toBe(true);
    expect(lastProps().eventWindow).toBe(5);
  });

  it('marks the pick, then tells the caller', () => {
    renderField();
    fireEvent.click(screen.getByRole('radio', { name: '10' }));

    expect(onChange).toHaveBeenCalledWith(10);
    expect(performance.getEntriesByName('event-window-change')).toHaveLength(1);
  });

  it('draws no field without the prop', () => {
    renderMapShell({ layers: [polityLayer, pinsLayer([])] });

    expect(screen.queryByRole('radio', { name: '10' })).toBeNull();
    expect(lastProps().eventWindow).toBeUndefined();
  });
});

// MAP-05: a layer is one file and one line in the list.
it('gives a second layer its own row and toggle', () => {
  renderMapShell({ layers: [polityLayer, testLayer] });

  fireEvent.click(screen.getByRole('checkbox', { name: 'Test layer' }));
  expect(lastProps().visible).toEqual({
    [polityLayer.id]: true,
    [testLayer.id]: false,
  });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Test layer' }));
  expect(lastProps().visible[testLayer.id]).toBe(true);
});

// MAP-03
it('moves the Map date from the date dock', () => {
  renderMapShell();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(lastProps().mapDay).toBeLessThan(dayOf(new Date()));
});

const AREA = { validFrom: toDay('2000-01-01'), validTo: null };

// BND-04
it('draws the note and the span of the contested areas in the dock, and counts again on each date', () => {
  renderMapShell({ contested: [AREA] });
  screen.getByText('1 contested claim on this date');
  expect(screen.getAllByTestId('contested-span')).toHaveLength(1);
  fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  fireEvent.change(screen.getByRole('slider', { name: 'Map date' }), {
    target: { value: String(toDay('1999-06-01')) },
  });
  expect(screen.queryByText(/contested claim/)).toBeNull();
  expect(screen.getByTestId('contested-note').textContent).toBe('');
});

// BND-04
it('draws no note, no kept box and no span with no contested area', () => {
  const { unmount } = renderMapShell();

  expect(screen.queryByTestId('contested-note')).toBeNull();
  expect(screen.queryByTestId('contested-span')).toBeNull();
  unmount();
  renderMapShell({ contested: [] });
  expect(screen.queryByTestId('contested-note')).toBeNull();
  expect(screen.queryByTestId('contested-span')).toBeNull();
});

// NFR-05
it('sets --dock-height on the layout box before the first padding', () => {
  renderMapShell();
  expect(
    screen
      .getByTestId('dock-slot')
      .parentElement?.style.getPropertyValue('--dock-height')
  ).toBe(`${LAYOUT_BOX.bottom - LAYOUT_BOX.top}px`);
});

// PIN-03
it('gives a layer the Map date for its row text, and again when the date moves', () => {
  const dated: Layer = {
    ...testLayer,
    description: day => `Shows day ${day}`,
  };

  renderMapShell({ layers: [dated] });
  // The row text is the description of the checkbox.
  const checkbox = (rowText: string) =>
    screen.getByRole('checkbox', { description: rowText, name: 'Test layer' });

  checkbox(`Shows day ${dayOf(new Date())}`);
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  checkbox(`Shows day ${lastProps().mapDay}`);
  expect(lastProps().mapDay).toBeLessThan(dayOf(new Date()));
});

// PIN-03
it('shows what the page puts in the toast slot', () => {
  const { rerender } = renderMapShell();

  expect(screen.queryByText('Your pins did not load.')).toBeNull();
  rerender(mapShell({ toast: <p>Your pins did not load.</p> }));
  expect(screen.getByText('Your pins did not load.').tagName).toBe('P');
});

// PIN-03
it('draws no toast box when the page gives no toast', () => {
  const { container, rerender } = renderMapShell();

  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the box has no role
  expect(container.querySelector('.toast')).toBeNull();
  rerender(mapShell({ toast: <p>Your pins did not load.</p> }));
  // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- the box has no role
  expect(container.querySelector('.toast')).not.toBeNull();
});

/** Switches the row of a layer, and tells if the credits name the source of the Polities. */
const creditedAfterSwitch = (row: string) => {
  fireEvent.click(screen.getByRole('checkbox', { name: row }));

  return screen.queryByText('Made with Natural Earth') !== null;
};

// NFR-08, MAP-02
it('credits the source of the Polities only while the Polities row is on', () => {
  renderMapShell();

  fireEvent.click(screen.getByRole('button', { name: 'Credits' }));
  screen.getByText('Made with Natural Earth');
  expect(creditedAfterSwitch('Polities')).toBe(false);
  expect(creditedAfterSwitch('Polities')).toBe(true);
});

// NFR-08, BND-10 (#1663 plan D3)
it('credits the source of the Polities while either "Polities" or "African polities" is on', () => {
  renderMapShell({ layers: [polityLayer, areaLayer] });

  fireEvent.click(screen.getByRole('button', { name: 'Credits' }));
  expect(creditedAfterSwitch('Polities')).toBe(true);
  expect(creditedAfterSwitch('African polities')).toBe(false);
  expect(creditedAfterSwitch('Polities')).toBe(true);
});

// MAP-05
it('starts a layer with `startsOff` unchecked, and each other layer checked', () => {
  renderMapShell({ layers: [polityLayer, districtLayer([])] });

  expect(lastProps().visible).toEqual({
    [DISTRICT_ROW]: false,
    [polityLayer.id]: true,
  });
  expect(screen.getByRole('checkbox', { name: 'Districts' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Districts' }));
  expect(lastProps().visible[DISTRICT_ROW]).toBe(true);
});

// NFR-08, MAP-05
it('credits the source of the Polities while only "Districts" is on', () => {
  renderMapShell({ layers: [polityLayer, districtLayer([])] });

  fireEvent.click(screen.getByRole('button', { name: 'Credits' }));
  expect(creditedAfterSwitch('Polities')).toBe(false);
  expect(creditedAfterSwitch('Districts')).toBe(true);
  expect(creditedAfterSwitch('Districts')).toBe(false);
});

// MAP-05
it('selects the tab Layers of the panel, and links it to the body', () => {
  renderMapShell();

  const tab = screen.getByRole('tab', { name: 'Layers' });

  expect(tab.getAttribute('aria-selected')).toBe('true');
  expect(tab.getAttribute('aria-controls')).toBeTruthy();
  expect(screen.getByRole('tabpanel').id).toBe(
    tab.getAttribute('aria-controls')
  );
});

// MAP-02
it('hides and restores the Polities from the Layers panel', () => {
  renderMapShell();

  const row = screen.getByRole('checkbox', { name: 'Polities' });

  fireEvent.click(row);
  expect(lastProps().visible[polityLayer.id]).toBe(false);
  fireEvent.click(row);
  expect(lastProps().visible[polityLayer.id]).toBe(true);
});

it('opens and closes the sources dialog from the credits line', () => {
  renderMapShell();

  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Attributions' }));
  screen.getByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

// NFR-05, NFR-08
it('collapses the credits to one line on desktop', () => {
  renderMapShell();

  expect(
    screen
      .getByRole('button', { name: 'Credits' })
      .getAttribute('aria-expanded')
  ).toBe('false');
});

// PIN-01
it('puts `action` in the action slot and `panel` in the place of the Layers panel', () => {
  const { rerender } = render(
    <MapShell
      {...account}
      action={<button type='button'>Add a pin</button>}
      coverage={coverage}
      layers={layers}
      panel={() => <p>The form panel</p>}
      sources={sources}
    />
  );

  expect(screen.getByTestId('action-slot').textContent).toBe('Add a pin');
  expect(screen.getByTestId('panel-slot').textContent).toBe('The form panel');
  expect(screen.queryByRole('tab', { name: 'Layers' })).toBeNull();

  rerender(
    <MapShell
      {...account}
      coverage={coverage}
      layers={layers}
      sources={sources}
    />
  );
  expect(screen.queryByTestId('action-slot')).toBeNull();
  expect(screen.getByTestId('panel-slot').textContent).toContain('Polities');
  screen.getByRole('tab', { name: 'Layers' });
});

// PIN-01, EXP-04 (M3.3.12 D10)
it('gives `panel` the Map date and the Polity on it', () => {
  const panel = vi.fn(() => <p>The form panel</p>);

  renderMapShell({ panel });

  const [[map]] = panel.mock.calls as unknown as [
    [{ mapDay: number; polity: (point: object) => string | undefined }],
  ];

  expect(map.mapDay).toBe(dayOf(new Date()));
  // The polity data has not loaded in this test.
  expect(map.polity({ latitude: -26, longitude: 28 })).toBeUndefined();
});

// PIN-01 (GEO.4 D3, D6)
it('lets `panel` centre the map on a point and keeps the Map date', () => {
  const panel = vi.fn(() => <p>The form panel</p>);

  renderMapShell({ panel });
  handle.centreOn.mockClear();

  const [[map]] = panel.mock.calls as unknown as [
    [{ showPoint: (position: [number, number]) => void }],
  ];

  act(() => map.showPoint([18.4, -33.9]));

  expect(handle.centreOn).toHaveBeenCalledWith([18.4, -33.9]);
});

// EXP-05
it('draws no `sheet` on a desktop', () => {
  const sheet = vi.fn(() => <p>The person sheet</p>);

  renderMapShell({ sheet });

  expect(sheet).not.toHaveBeenCalled();
  expect(screen.queryByText('The person sheet')).toBeNull();
});

// EXP-05 (M3.4.6 D4, D7)
describe('a panel in the place of the tabs', () => {
  const WithPanel = () => {
    const [value, setValue] = useState<PinFilters>(NO_FILTERS);
    const [open, setOpen] = useState(false);

    return (
      <MapShell
        {...account}
        action={
          <button onClick={() => setOpen(true)} type='button'>
            Open the panel
          </button>
        }
        coverage={coverage}
        filters={{ onChange: setValue, value }}
        layers={[polityLayer, pinsLayer([])]}
        panel={
          open
            ? map => (
                <button onClick={map.afterClose(() => setOpen(false))}>
                  Close the panel
                </button>
              )
            : undefined
        }
        sources={sources}
      />
    );
  };

  it('brings the tab back, and puts the focus on it', () => {
    render(<WithPanel />);
    fireEvent.click(screen.getByRole('tab', { name: 'Filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open the panel' }));
    expect(screen.queryByRole('tab', { name: 'Filters' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close the panel' }));

    const tab = screen.getByRole('tab', { name: 'Filters' });

    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(tab).toHaveFocus();
  });

  it('moves no focus before a close', () => {
    render(<WithPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Open the panel' }));
    expect(document.body).toHaveFocus();
  });

  it('gives the last day and the move of a search pick', () => {
    const panel = vi.fn(() => <p>The panel</p>);

    renderMapShell({ panel });

    const [[map]] = panel.mock.calls as unknown as [
      [{ lastDay: number; moveTo: (move: SearchMove) => void }],
    ];
    const onEnd = vi.fn();

    handle.centreOn.mockClear();
    expect(map.lastDay).toBe(dayOf(new Date()));
    act(() => map.moveTo({ onEnd, position: [18.4, -33.9] }));
    expect(handle.centreOn).toHaveBeenCalledOnce();
    expect(handle.centreOn).toHaveBeenCalledWith(
      [18.4, -33.9],
      onEnd,
      undefined
    );
  });
});

describe('on a phone', () => {
  let desktop: () => void;

  beforeEach(() => {
    overlayBox = PHONE_BOX;
    desktop = stubPhone();
  });

  afterEach(() => {
    desktop();
  });

  // EXP-01
  it('ends the Pins group of the Layers sheet with the Event window', () => {
    render(
      <MapShell
        {...account}
        coverage={coverage}
        eventWindow={{ onChange: vi.fn(), value: 5 }}
        layers={[polityLayer, pinsLayer([])]}
        sources={sources}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Layers and filters' }));
    expect(
      within(
        within(screen.getByRole('dialog')).getByRole('group', { name: 'Pins' })
      ).getByRole('radio', { name: '5' })
    ).toBeChecked();
  });

  // NFR-05
  it('draws no panel, even when the caller gives one', () => {
    render(
      <MapShell
        {...account}
        coverage={coverage}
        layers={layers}
        panel={() => <p>The form panel</p>}
        sources={sources}
      />
    );

    expect(screen.queryByTestId('panel-slot')).toBeNull();
  });

  // EXP-05
  it('draws `sheet` after the layout, and folds the date sheet with `foldSheet`', () => {
    render(
      <MapShell
        {...account}
        coverage={coverage}
        layers={layers}
        sheet={map => (
          <button onClick={map.foldSheet} type='button'>
            The person sheet
          </button>
        )}
        sources={sources}
      />
    );

    const grabber = () =>
      screen.getByRole('button', { name: /(Expand|Fold) the sheet/ });

    fireEvent.click(grabber());
    expect(grabber().getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'The person sheet' }));
    expect(grabber().getAttribute('aria-expanded')).toBe('false');
  });

  // NFR-03
  it('puts the account menu in the search pill', () => {
    renderMapShell();

    expect(
      within(screen.getByRole('search')).getAllByRole('button', {
        name: 'Account menu',
      })
    ).toHaveLength(1);
  });

  // NFR-05
  it('draws the date sheet, the Layers button and the credits, and no panel or dock', () => {
    renderMapShell();

    screen.getByRole('region', { name: 'Map date' });
    screen.getByRole('button', { name: 'Layers and filters' });
    screen.getByRole('button', { name: 'Attributions' });
    expect(
      screen
        .getByRole('button', { name: 'Credits' })
        .getAttribute('aria-expanded')
    ).toBe('false');
    expect(screen.queryByText(/Made with Natural Earth/)).toBeNull();
    expect(
      screen.queryByRole('complementary', { name: 'Layers and filters' })
    ).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(lastProps().padding).toEqual(gapsOf(PHONE_BOX));
  });

  // MAP-03
  it('expands the sheet to the slider, which moves the Map date', () => {
    renderMapShell();
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand the sheet' }));

    const slider = screen.getByRole('slider', { name: 'Map date' });

    fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true });
    expect(lastProps().mapDay).toBeLessThan(dayOf(new Date()));
  });

  // BND-04, D2
  it('draws the span on the open sheet slider, and no note', () => {
    renderMapShell({ contested: [AREA] });
    expect(screen.queryByTestId('contested-span')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand the sheet' }));
    expect(screen.getAllByTestId('contested-span')).toHaveLength(1);
    expect(screen.queryByTestId('contested-note')).toBeNull();
    expect(screen.queryByText(/contested claim/)).toBeNull();
  });

  // MAP-05
  it('opens the Layers sheet with the groups and the legend, and no tab list', () => {
    renderMapShell({ layers: [polityLayer, pinsLayer([])] });
    fireEvent.click(screen.getByRole('button', { name: 'Layers and filters' }));

    const sheet = screen.getByRole('dialog');

    within(sheet).getByRole('group', { name: 'Boundaries' });
    within(sheet).getByRole('group', { name: 'Pins' });
    within(sheet).getByRole('heading', { name: 'Reading the map' });
    expect(within(sheet).queryByRole('tablist')).toBeNull();
    within(sheet).getByText('Contested claim');
  });

  // MAP-02
  it('opens Layers in a sheet, turns the Polities off and closes it', () => {
    renderMapShell();
    fireEvent.click(screen.getByRole('button', { name: 'Layers and filters' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Polities' }));
    expect(lastProps().visible[polityLayer.id]).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    const heading = screen.getByRole('heading', {
      hidden: true,
      name: 'Layers',
    });
    // eslint-disable-next-line testing-library/no-node-access -- jsdom gives the closed dialog no name, so a role query cannot find it
    const sheet = heading.closest('dialog') as HTMLDialogElement;

    expect(sheet.open).toBe(false);
  });

  const Filtered = () => {
    const [value, setValue] = useState<PinFilters>(NO_FILTERS);

    return (
      <MapShell
        {...account}
        coverage={coverage}
        filters={{ onChange: setValue, value }}
        layers={[polityLayer, pinsLayer([])]}
        sources={sources}
      />
    );
  };
  const openSheet = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Layers and filters' }));
  // Renders the filtered shell, opens its sheet on Filters and turns the Birth chip off.
  const pickBirthOnFilters = () => {
    render(<Filtered />);
    openSheet();
    fireEvent.click(screen.getByRole('tab', { name: 'Filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Birth' }));
  };

  // EXP-03
  it('opens the sheet "Layers and filters" on Layers, with the groups and the legend', () => {
    render(<Filtered />);
    openSheet();

    const sheet = screen.getByRole('dialog', { name: 'Layers and filters' });

    expect(
      within(sheet)
        .getAllByRole('tab')
        .map(tab => tab.textContent)
    ).toEqual(['Layers', 'Filters']);
    within(sheet).getByRole('group', { name: 'Boundaries' });
    within(sheet).getByRole('heading', { name: 'Reading the map' });
  });

  // NFR-05
  it('starts with both Layers sheets closed', () => {
    // jsdom gives the closed dialog no name, so a role query cannot find it.
    const dialogOf = (element: HTMLElement) =>
      // eslint-disable-next-line testing-library/no-node-access -- see above
      element.closest('dialog') as HTMLDialogElement;
    const { unmount } = render(<Filtered />);
    const tab = () => screen.getByRole('tab', { hidden: true, name: 'Layers' });

    expect(dialogOf(tab()).open).toBe(false);
    openSheet();
    expect(dialogOf(tab()).open).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(dialogOf(tab()).open).toBe(false);
    unmount();

    renderMapShell();
    expect(
      dialogOf(screen.getByRole('heading', { hidden: true, name: 'Layers' }))
        .open
    ).toBe(false);
  });

  // EXP-03
  it('keeps the filters after a close, and reopens on the last tab', () => {
    pickBirthOnFilters();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    openSheet();
    expect(
      screen
        .getByRole('tab', { name: 'Filters, 1 active' })
        .getAttribute('aria-selected')
    ).toBe('true');
    expect(
      screen.getByRole('button', { name: 'Birth' }).getAttribute('aria-pressed')
    ).toBe('false');
  });

  // EXP-03
  it('disables Person, Surname and Branch while the Persons failed, and the chips work', () => {
    render(
      <MapShell
        {...account}
        coverage={coverage}
        filters={{
          onChange: vi.fn(),
          people: {
            branchChoices: [{ label: 'Choose a person', value: '' }],
            branchDisabled: true,
            choices: [{ label: 'Anyone', value: '' }],
            disabled: true,
            helper: 'Matches spelling variants too',
          },
          value: NO_FILTERS,
        }}
        layers={[polityLayer, pinsLayer([])]}
        sources={sources}
      />
    );
    openSheet();
    fireEvent.click(screen.getByRole('tab', { name: 'Filters' }));

    for (const label of ['Person', 'Surname', 'Branch']) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }

    expect(screen.getByRole('button', { name: 'Birth' })).toBeEnabled();
  });

  // EXP-03
  it('resets every filter from "Clear filters"', () => {
    pickBirthOnFilters();
    expect(clearFilters()).toBe('Filters');
  });
});

const typeDate = (text: string) => {
  const field = screen.getByRole('textbox', { name: 'Date shown' });

  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: 'Enter' });
};

// MAP-03
it('moves the Map date, slider and map to a typed day', () => {
  renderMapShell();
  fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  typeDate('1995-06-15');
  expect(lastProps().mapDay).toBe(toDay('1995-06-15'));
  expect(
    (screen.getByRole('slider', { name: 'Map date' }) as HTMLInputElement).value
  ).toBe(String(toDay('1995-06-15')));
});

it('keeps an impossible day in the field and the map where it was', () => {
  renderMapShell();
  fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  typeDate('1901-02-28');

  const before = lastProps().mapDay;

  typeDate('1901-02-30');
  screen.getByText('February 1901 has 28 days.');
  expect(
    (screen.getByRole('textbox', { name: 'Date shown' }) as HTMLInputElement)
      .value
  ).toBe('1901-02-30');
  expect(lastProps().mapDay).toBe(before);
});

describe('the pre-boundary notice', () => {
  const first = [{ validFrom: toDay('1910-05-31'), validTo: null }];
  const title = (year: string) =>
    screen.queryByText(`No borders are mapped for ${year} yet`);

  const renderOn = (spans: Validity[] = first) => {
    render(
      <MapShell
        {...account}
        coverage={spans}
        layers={layers}
        sources={sources}
      />
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  };

  /** Types a Map date that shows a card, and closes the card. */
  const closeCardOn = (date: string) => {
    typeDate(date);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  };

  // MAP-03
  it('shows the card with the nearest year before the first date', () => {
    renderOn();
    typeDate('1900-06-01');
    expect(title('1900')).toBeTruthy();
    screen.getByText('The nearest borders are from 1910.');
    screen.getByRole('button', { name: 'Jump to 1910' });
  });

  // MAP-03
  it('shows on 1910-05-30 with full dates and not on 1910-05-31', () => {
    renderOn();
    typeDate('1910-05-30');
    expect(title('30 May 1910')).toBeTruthy();
    screen.getByRole('button', { name: 'Jump to 31 May 1910' });
    typeDate('1910-05-31');
    expect(title('30 May 1910')).toBeNull();
    expect(screen.queryByText(/^No borders are mapped for/)).toBeNull();
  });

  // MAP-03
  it('points back to the end of an earlier span', () => {
    renderOn([
      { validFrom: toDay('1652-04-06'), validTo: toDay('1847-12-17') },
      { validFrom: toDay('1910-05-31'), validTo: null },
    ]);
    typeDate('1850-01-01');
    screen.getByText('The nearest borders are from 1847.');
    fireEvent.click(screen.getByRole('button', { name: 'Jump to 1847' }));
    expect(lastProps().mapDay).toBe(toDay('1847-12-16'));
    expect(title('1850')).toBeNull();
  });

  // MAP-03
  it('shows full dates on 1 January 1652, in the card and the warning', () => {
    renderOn([{ validFrom: toDay('1652-04-06'), validTo: null }]);
    typeDate('1652-01-01');
    expect(title('1 January 1652')).toBeTruthy();
    screen.getByText('The nearest borders are from 6 April 1652.');
    screen.getByRole('button', { name: 'Jump to 6 April 1652' });
    screen.getByText('No borders are mapped for 1 January 1652 yet.');
  });

  // MAP-03
  it('jumps to the first date, dropping the card and the warning', () => {
    renderOn();
    typeDate('1750-01-01');
    screen.getByText('No borders are mapped for 1750 yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Jump to 1910' }));
    expect(lastProps().mapDay).toBe(toDay('1910-05-31'));
    expect(title('1910')).toBeNull();
    expect(
      screen.queryByText('No borders are mapped for 1750 yet.')
    ).toBeNull();
  });

  it('names whatever the first date is', () => {
    renderOn(coverage);
    typeDate('1900-06-01');
    expect(screen.getByRole('button', { name: 'Jump to 1994' })).toBeVisible();
  });

  // MAP-02
  it('shows no card with the Polities off', () => {
    renderOn();
    typeDate('1900-06-01');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Polities' }));
    expect(title('1900')).toBeNull();
  });

  // MAP-03
  it('closes the borders card on its own and keeps it away on another date', () => {
    renderOn();
    closeCardOn('1750-01-01');
    expect(title('1750')).toBeNull();
    expect(screen.getByRole('slider', { name: 'Map date' })).toHaveFocus();
    typeDate('1900-06-01');
    expect(title('1900')).toBeNull();
  });

  const renderWithPins = () => {
    render(
      <MapShell
        {...account}
        coverage={first}
        filters={{
          nearest: () => toDay('1960-01-01'),
          onChange: vi.fn(),
          value: NO_FILTERS,
        }}
        layers={layers}
        sources={sources}
      />
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
  };
  const pinsTitle = (year: string) => screen.queryByText(`No pins in ${year}`);

  // MAP-03
  it('shows the Pins card on a date with borders after the user closes the borders card', () => {
    renderWithPins();
    closeCardOn('1750-01-01');
    expect(title('1750')).toBeNull();
    expect(pinsTitle('1750')).toBeNull();
    typeDate('1950-01-01');
    expect(pinsTitle('1950')).toBeTruthy();
  });

  // MAP-03
  it('shows the borders card on a date with no borders after the user closes the Pins card', () => {
    renderWithPins();
    closeCardOn('1950-01-01');
    expect(pinsTitle('1950')).toBeNull();
    typeDate('1750-01-01');
    expect(title('1750')).toBeTruthy();
  });

  it('shows no card when there are no Boundary versions', () => {
    renderOn([]);
    typeDate('1900-06-01');
    expect(title('1900')).toBeNull();
  });

  // BND-01
  it('shows the card when only a district version exists', () => {
    render(
      <MapShell
        {...account}
        coverage={boundaryCoverage(
          dataOf(
            { ...version('1800-01-01', '1900-01-01'), level: 'district' },
            version('1910-05-31', null)
          )
        )}
        layers={layers}
        sources={sources}
      />
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Day' }));
    typeDate('1850-01-01');
    expect(screen.getByRole('button', { name: 'Jump to 1910' })).toBeVisible();
  });

  // MAP-03
  it('shows the card but no warning when the slider moves to 1900', () => {
    renderOn();
    fireEvent.change(screen.getByRole('slider', { name: 'Map date' }), {
      target: { value: String(toDay('1900-01-01')) },
    });
    expect(title('1900')).toBeTruthy();
    expect(
      screen.queryByText('No borders are mapped for 1900 yet.')
    ).toBeNull();
  });

  it('warns of a typed date without borders, not as an error', () => {
    renderOn();
    typeDate('1750-01-01');
    expect(lastProps().mapDay).toBe(toDay('1750-01-01'));
    expect(
      screen
        .getByRole('textbox', { name: 'Date shown' })
        .getAttribute('aria-invalid')
    ).not.toBe('true');
    expect(
      screen
        .getByText('No borders are mapped for 1750 yet.')
        .getAttribute('role')
    ).toBe('status');
  });
});

// MAP-03
describe('focusDate', () => {
  const stepper = (back: boolean) =>
    render(
      <section aria-label='Map date'>
        <button aria-label='Back' disabled={back} type='button' />
        <button aria-label='Forward' type='button' />
      </section>
    );

  it('focuses the slider first', () => {
    render(
      <section aria-label='Map date'>
        <button aria-label='Back' type='button' />
        <input aria-label='Map date' type='range' />
      </section>
    );
    focusDate();
    expect(screen.getByRole('slider', { name: 'Map date' })).toHaveFocus();
  });

  it('focuses Back when no slider shows', () => {
    stepper(false);
    focusDate();
    expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus();
  });

  it('focuses Forward when Back is disabled', () => {
    stepper(true);
    focusDate();
    expect(screen.getByRole('button', { name: 'Forward' })).toHaveFocus();
  });

  it('does nothing when no control shows', () => {
    expect(() => focusDate()).not.toThrow();
  });
});

// PIN-10
describe('focusPanel', () => {
  it('focuses the selected tab', () => {
    renderMapShell();
    focusPanel();
    expect(screen.getByRole('tab', { selected: true })).toHaveFocus();
  });

  it('focuses Close of the Person panel when no tab shows', () => {
    render(
      <aside aria-label='Person panel'>
        <button aria-label='Close' type='button' />
      </aside>
    );
    focusPanel();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('focuses nothing when neither shows', () => {
    expect(() => focusPanel()).not.toThrow();
  });
});

// PIN-02
describe('the Pin popup', () => {
  const today = dayOf(new Date());
  const open = { id: 'p1', position: [18.4, -33.9] as [number, number] };
  const popup = vi.fn(
    (
      form: string,
      _day: number,
      place?: { x: number; y: number },
      fold?: () => void
    ) => (
      <div data-fold={fold ? 'yes' : 'no'} data-testid={`popup-${form}`}>
        {place ? `${place.x},${place.y}` : 'no place'}
      </div>
    )
  );
  const renderPin = (
    props: Partial<Parameters<typeof MapShell>[0]> = {},
    shown = { validFrom: asDay(today - 100), validTo: null }
  ) =>
    render(
      <MapShell
        {...account}
        coverage={coverage}
        layers={layers}
        pin={{ open, popup, shown }}
        sources={sources}
        {...props}
      />
    );

  beforeEach(() => {
    popup.mockClear();
  });

  it('gives the map the open Pin and reports a click on a Pin or on empty map', () => {
    const onClosePin = vi.fn();
    const onOpenPin = vi.fn();

    renderPin({ onClosePin, onOpenPin });
    expect(lastProps().open).toEqual(open);
    lastProps().onOpenPin('p2');
    expect(onOpenPin).toHaveBeenCalledWith('p2');
    lastProps().onEmptyClick({ latitude: 1, longitude: 2 });
    expect(onClosePin).toHaveBeenCalledOnce();
  });

  // PIN-01
  it('closes the Pin popup and then reports the point of a click on empty map', () => {
    const calls: string[] = [];
    const onClosePin = vi.fn(() => calls.push('close'));
    const onEmptyClick = vi.fn(() => calls.push('empty'));
    const point = { latitude: -33.9, longitude: 18.4 };

    renderPin({ onClosePin, onEmptyClick });
    lastProps().onEmptyClick(point);
    expect(onEmptyClick).toHaveBeenCalledWith(point);
    expect(calls).toEqual(['close', 'empty']);
  });

  // PIN-01
  it('takes a click on empty map when the page gives no handler', () => {
    renderPin({ onClosePin: undefined });
    expect(() =>
      lastProps().onEmptyClick({ latitude: 1, longitude: 2 })
    ).not.toThrow();
  });

  it('takes a click on a Pin when the page gives no handler', () => {
    renderPin();
    expect(() => lastProps().onOpenPin('p2')).not.toThrow();
  });

  it('places the popup at the point of the Pin on a desktop, once the map reports it', () => {
    renderPin();
    expect(screen.queryByTestId('popup-floating')).toBeNull();

    act(() => lastProps().onOpenPoint({ x: 400, y: 300 }));
    expect(screen.getByTestId('popup-floating').textContent).toBe('400,300');
    expect(screen.queryByTestId('popup-inline')).toBeNull();
    act(() => lastProps().onOpenPoint({ x: 410, y: 310 }));
    expect(screen.getByTestId('popup-floating').textContent).toBe('410,310');
    act(() => lastProps().onOpenPoint(null));
    expect(screen.queryByTestId('popup-floating')).toBeNull();
  });

  it('draws no popup and no map open Pin when no Pin is open', () => {
    renderPin({ pin: undefined });
    expect(lastProps().open).toBeUndefined();
    expect(popup).not.toHaveBeenCalled();
  });

  it('closes the popup on Esc', () => {
    const onClosePin = vi.fn();

    renderPin({ onClosePin });
    expect(escapeCalls(onClosePin)).toEqual([0, 1]);
  });

  // PIN-10
  it('leaves the Esc to a popup that closes itself', () => {
    const onClosePin = vi.fn();

    renderPin({
      onClosePin,
      pin: {
        open,
        ownEscape: true,
        popup,
        shown: { validFrom: asDay(today - 100), validTo: null },
      },
    });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClosePin).not.toHaveBeenCalled();
  });

  it('keeps the popup when a dialog owns the Esc', () => {
    const onClosePin = vi.fn();

    renderPin({ onClosePin });
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Sources and attributions' })
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClosePin).not.toHaveBeenCalled();
  });

  it('keeps the popup when another handler prevented the Esc', () => {
    const onClosePin = vi.fn();
    const press = createEvent.keyDown(document, { key: 'Escape' });

    renderPin({ onClosePin });
    press.preventDefault();
    fireEvent(document, press);
    expect(onClosePin).not.toHaveBeenCalled();
  });

  it('listens for Esc only while a Pin is open', () => {
    const onClosePin = vi.fn();

    renderPin({ onClosePin, pin: undefined });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClosePin).not.toHaveBeenCalled();
  });

  it('takes Esc when the page gives no handler', () => {
    const failed = vi.fn();

    window.addEventListener('error', failed);
    onTestFinished(() => window.removeEventListener('error', failed));
    renderPin({ onClosePin: undefined });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(failed).not.toHaveBeenCalled();
  });

  it('calls the latest handler on Esc, and stops listening when the Pin closes', () => {
    const first = vi.fn();
    const second = vi.fn();
    const shown = { validFrom: asDay(0), validTo: null };
    const shell = (withPin: boolean, onClosePin: () => void) => (
      <MapShell
        {...account}
        coverage={coverage}
        layers={layers}
        onClosePin={onClosePin}
        pin={withPin ? { open, popup, shown } : undefined}
        sources={sources}
      />
    );
    const { rerender } = render(shell(false, first));

    rerender(shell(true, first));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(first).toHaveBeenCalledOnce();
    rerender(shell(true, second));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(second).toHaveBeenCalledOnce();
    expect(first).toHaveBeenCalledOnce();
    rerender(shell(false, second));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(second).toHaveBeenCalledOnce();
  });

  describe('a click on a desktop, then a phone', () => {
    const grabber = () =>
      screen.getByRole('button', { name: /(Expand|Fold) the sheet/ });
    const shell = () => (
      <MapShell
        {...account}
        coverage={coverage}
        layers={layers}
        sources={sources}
      />
    );
    const tapOnDesktop = (tap: () => void) => {
      const { rerender } = render(shell());

      act(tap);
      // The next render reads the phone query again.
      const desktop = stubPhone();

      rerender(shell());

      return desktop;
    };

    // NFR-05
    it('keeps a click on empty map out of the date sheet', () => {
      const desktop = tapOnDesktop(() =>
        lastProps().onEmptyClick({ latitude: -26, longitude: 28 })
      );

      onTestFinished(desktop);
      expect(screen.queryByText('Point on the map')).toBeNull();
      expect(grabber().getAttribute('aria-expanded')).toBe('false');
    });

    // NFR-05
    it('keeps the date sheet folded after a click on a Pin', () => {
      const desktop = tapOnDesktop(() => lastProps().onOpenPin('p1'));

      onTestFinished(desktop);
      expect(grabber().getAttribute('aria-expanded')).toBe('false');
    });
  });

  it('closes the popup when the Map date hides its Pin, and not before', () => {
    const onClosePin = vi.fn();

    renderPin({ onClosePin });
    expect(onClosePin).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClosePin).toHaveBeenCalledOnce();
  });

  it('keeps the popup while the Map date still shows its Pin', () => {
    const onClosePin = vi.fn();

    renderPin({ onClosePin }, { validFrom: asDay(0), validTo: null });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClosePin).not.toHaveBeenCalled();
  });

  it('closes the popup when the Pins row is switched off, and for no other row', () => {
    const onClosePin = vi.fn();
    const pins = { ...testLayer, id: PINS_LAYER_ID, label: 'Pins' };

    renderPin({ layers: [polityLayer, testLayer, pins], onClosePin });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Test layer' }));
    expect(onClosePin).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Pins' }));
    expect(onClosePin).toHaveBeenCalledOnce();
  });

  // PIN-01
  describe('the click popup', () => {
    const click = {
      popup: vi.fn((place: { x: number; y: number }, chain: ReactNode) => (
        <div data-testid='popup-click'>
          {`${place.x},${place.y}`}
          {chain}
        </div>
      )),
      position: [18.4, -33.9] as [number, number],
    };

    it('gives the map the clicked position and draws the popup at its point', () => {
      renderPin({ click, pin: undefined });
      expect(lastProps().clicked).toEqual([18.4, -33.9]);
      expect(screen.queryByTestId('popup-click')).toBeNull();
      act(() => lastProps().onOpenPoint({ x: 50, y: 60 }));
      expect(screen.getByTestId('popup-click').textContent).toBe('50,60');
    });

    it('draws the Pin popup, not the click popup, when both are given', () => {
      renderPin({ click });
      act(() => lastProps().onOpenPoint({ x: 50, y: 60 }));
      expect(screen.getByTestId('popup-floating').textContent).toBe('50,60');
      expect(screen.queryByTestId('popup-click')).toBeNull();
    });

    it('gives the map no clicked position without a click', () => {
      renderPin({ pin: undefined });
      expect(lastProps().clicked).toBeUndefined();
    });

    describe('the chain rows', () => {
      const here = {
        popup: click.popup,
        position: [28, -26] as [number, number],
      };
      const load = () =>
        act(() => lastProps().lookupSource.onData(boundaryFile(LOOKUP, [])));
      const open = () => {
        renderPin({ click: here, pin: undefined });
        act(() => lastProps().onOpenPoint({ x: 50, y: 60 }));
      };

      it('names the polities source for the map', () => {
        open();
        expect(lastProps().lookupSource.id).toBe('polities');
      });

      // MAP-07
      it('shows the loading bar until the polities load, then the name at the point', () => {
        open();
        within(screen.getByTestId('popup-click')).getByTestId('loading-bar');
        load();
        expect(screen.getByTestId('popup-click').textContent).toBe(
          '50,60Alpha'
        );
      });

      // MAP-07
      it('follows the Map date', () => {
        open();
        load();
        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(screen.getByTestId('popup-click').textContent).toBe(
          '50,60No boundary known on this date'
        );
        fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
        expect(screen.getByTestId('popup-click').textContent).toBe(
          '50,60Alpha'
        );
      });

      it('shows no rows and no bar when the load fails', () => {
        open();
        act(() => lastProps().lookupSource.onError());
        expect(screen.getByTestId('popup-click').textContent).toBe('50,60');
      });
    });
  });

  // NFR-05
  describe('on a phone', () => {
    let desktop: () => void;

    beforeEach(() => {
      desktop = stubPhone();
    });

    afterEach(() => {
      desktop();
    });

    it('floats no click popup', () => {
      renderPin({
        click: {
          popup: () => <div data-testid='popup-click' />,
          position: [1, 2],
        },
        pin: undefined,
      });
      act(() => lastProps().onOpenPoint({ x: 50, y: 60 }));
      expect(screen.queryByTestId('popup-click')).toBeNull();
    });

    it('puts the details in the date sheet, and floats none', () => {
      renderPin();

      expect(
        within(screen.getByRole('region', { name: 'Map date' })).getByTestId(
          'popup-inline'
        ).textContent
      ).toBe('no place');
      act(() => lastProps().onOpenPoint({ x: 400, y: 300 }));
      expect(screen.queryByTestId('popup-floating')).toBeNull();
      expect(popup).toHaveBeenCalledWith(
        'inline',
        today,
        undefined,
        expect.any(Function)
      );
    });

    // NFR-05
    it('folds the sheet when the inline popup calls `fold`, and not when the Pin closes', () => {
      const onClosePin = vi.fn();
      const grabber = () =>
        screen.getByRole('button', { name: 'Expand the sheet' });

      renderPin({ onClosePin });
      act(() => lastProps().onOpenPin('p1'));
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
      act(() =>
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      );
      expect(onClosePin).toHaveBeenCalled();
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
      act(() => popup.mock.lastCall![3]!());
      expect(grabber().getAttribute('aria-expanded')).toBe('false');
    });

    it('gives the popup the new Map date when the date moves', () => {
      renderPin({}, { validFrom: asDay(0), validTo: null });
      const [, first] = popup.mock.lastCall!;

      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(popup.mock.lastCall![1]).toBeLessThan(first);
    });

    it('expands the sheet when a Pin opens, and keeps it expanded after a close', () => {
      const onOpenPin = vi.fn();
      const { rerender } = renderPin({ onOpenPin, pin: undefined });
      const grabber = () =>
        screen.getByRole('button', { name: 'Expand the sheet' });

      expect(grabber().getAttribute('aria-expanded')).toBe('false');
      act(() => lastProps().onOpenPin('p1'));
      expect(onOpenPin).toHaveBeenCalledWith('p1');
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
      rerender(
        <MapShell
          {...account}
          coverage={coverage}
          layers={layers}
          onOpenPin={onOpenPin}
          sources={sources}
        />
      );
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
    });

    describe('a tap on empty map', () => {
      const here = { latitude: -26, longitude: 28 };
      const tap = () => {
        renderPin({ pin: undefined });
        act(() => lastProps().lookupSource.onData(boundaryFile(LOOKUP, [])));
        act(() => lastProps().onEmptyClick(here));
      };
      const sheet = () => screen.getByRole('region', { name: 'Map date' });

      // NFR-05
      it('shows the point, the name and the phone note in the sheet, and expands it', () => {
        tap();

        const details = within(sheet());

        details.getByText('Point on the map');
        details.getByText('-26.000000, 28.000000');
        details.getByText('Alpha');
        details.getByText(/^Look-up only on a phone/);
        expect(details.queryByText('Add a pin here')).toBeNull();
        expect(
          screen
            .getByRole('button', { name: 'Expand the sheet' })
            .getAttribute('aria-expanded')
        ).toBe('true');
      });

      it('shows the loading bar until the polities load, and no rows after a failure', () => {
        renderPin({ pin: undefined });
        act(() => lastProps().onEmptyClick(here));
        within(sheet()).getByTestId('loading-bar');
        act(() => lastProps().lookupSource.onError());
        expect(within(sheet()).queryByTestId('loading-bar')).toBeNull();
        expect(within(sheet()).queryByText('Alpha')).toBeNull();
      });

      // NFR-05
      it('clears the point from Close, folds the sheet, and shows the next tap', () => {
        tap();
        fireEvent.click(within(sheet()).getByRole('button', { name: 'Close' }));
        expect(
          screen
            .getByRole('button', { name: 'Expand the sheet' })
            .getAttribute('aria-expanded')
        ).toBe('false');
        expect(within(sheet()).queryByText('Point on the map')).toBeNull();
        expect(within(sheet()).queryByRole('separator')).toBeNull();

        act(() =>
          lastProps().onEmptyClick({ latitude: -26.5, longitude: 28.5 })
        );
        within(sheet()).getByText('-26.500000, 28.500000');
      });

      it('shows the Pin popup, not the point, after a tap on a Pin', () => {
        tap();
        act(() => lastProps().onOpenPin('p1'));
        expect(within(sheet()).queryByText('Point on the map')).toBeNull();
      });

      it('calls the page handlers for the tap', () => {
        const onEmptyClick = vi.fn();

        renderPin({ onEmptyClick, pin: undefined });
        act(() => lastProps().onEmptyClick(here));
        expect(onEmptyClick).toHaveBeenCalledWith(here);
      });
    });

    it('leaves the sheet as it was with no Pin open', () => {
      renderPin({ pin: undefined });
      expect(screen.queryByTestId('popup-inline')).toBeNull();
      // MAP-07: with no Pin and no point, the sheet shows the Map date only, with no rule under it.
      expect(
        within(screen.getByRole('region', { name: 'Map date' })).queryByRole(
          'separator'
        )
      ).toBeNull();
      expect(
        screen
          .getByRole('button', { name: 'Expand the sheet' })
          .getAttribute('aria-expanded')
      ).toBe('false');
    });
  });
});

// EXP-04
describe('the desktop search bar', () => {
  const rows = [
    personResult('maria', 'Maria', 'Rossouw', '1850', '1920'),
  ] as ResultGroup['rows'];
  const group: ResultGroup = { heading: 'People', id: 'people', rows };
  const FIRST: SearchMove = {
    day: toDay('1850-01-01'),
    onEnd: vi.fn(),
    position: [18.4, -33.9],
  };

  const Controlled = ({
    disabled = false,
    message = false,
    move,
    onMapDay,
    onPick,
    pin,
  }: {
    disabled?: boolean;
    message?: boolean;
    move?: SearchMove;
    onMapDay?: (day: Day) => void;
    onPick?: (map: SearchMap) => void;
    pin?: Parameters<typeof MapShell>[0]['pin'];
  }) => {
    const [value, setValue] = useState('Ros');
    // The shell asks for the groups only when the `SearchMap` changes, so the function keeps its identity.
    const results = useCallback(() => [group], []);
    const onMapDayStable = useCallback(
      (day: Day) => onMapDay?.(day),
      [onMapDay]
    );

    return (
      <MapShell
        {...account}
        coverage={coverage}
        layers={[polityLayer, pinsLayer([])]}
        pin={pin}
        search={{
          disabled,
          empty: 'No people or places match',
          onChange: setValue,
          onMapDay: onMapDayStable,
          onPick: (_row, map) => {
            onPick?.(map);
            setValue('Maria Rossouw');

            return { message, move };
          },
          results,
          value,
        }}
        sources={sources}
      />
    );
  };

  const pick = () => {
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Ross' },
    });
    fireEvent.click(screen.getByText('Rossouw, Maria'));
  };

  // The search field after a pick that moves the map.
  const pickedInput = () => {
    render(<Controlled move={FIRST} />);
    pick();

    return screen.getByRole<HTMLInputElement>('combobox');
  };

  // The search field once the pick has selected the name on focus.
  const focusSelected = async () => {
    const input = pickedInput();

    input.focus();
    await waitFor(() => {
      expect(input.selectionEnd).toBe('Maria Rossouw'.length);
    });

    return input;
  };

  it('shows the bar, with the Wordmark, in the search slot', () => {
    render(<Controlled />);
    expect(screen.getByRole('search')).toContainElement(
      screen.getByRole('combobox', { name: 'Search people and places' })
    );
    screen.getByRole('button', { name: 'Account menu' });
  });

  describe('on a phone', () => {
    let desktop: () => void;
    const popup = vi.fn(() => <div data-testid='popup-inline' />);
    const shown = { validFrom: asDay(dayOf(new Date()) - 100), validTo: null };
    const pinOf = (id?: string) =>
      id === undefined
        ? undefined
        : {
            open: { id, position: [18.4, -33.9] as [number, number] },
            popup,
            shown,
          };
    const grabber = () =>
      screen.getByRole('button', { name: /(Expand|Fold) the sheet/ });

    beforeEach(() => {
      desktop = stubPhone();
    });

    afterEach(() => {
      desktop();
    });

    it('puts the search field in the pill, with the Avatar, and not in the bar', () => {
      render(<Controlled />);

      const pill = screen.getByRole('search');

      expect(pill).toContainElement(screen.getByRole('combobox'));
      expect(pill).toContainElement(
        screen.getByRole('button', { name: 'Account menu' })
      );
      expect(screen.queryByText('KinScape')).toBeNull();
    });

    it('lists the results of the search in the pill', () => {
      render(<Controlled />);
      fireEvent.change(screen.getByRole('combobox'), {
        target: { value: 'Ross' },
      });
      expect(screen.getByRole('search')).toContainElement(
        screen.getByText('Rossouw, Maria')
      );
    });

    it('disables the pill field while the search is not ready', () => {
      render(<Controlled disabled />);
      expect(screen.getByRole('combobox')).toBeDisabled();
    });

    it('closes the keyboard after a pick, keeps the name, and selects it on the next focus (D3)', async () => {
      const input = pickedInput();

      expect(input).not.toHaveFocus();
      expect(input.value).toBe('Maria Rossouw');
      input.focus();
      await waitFor(() => {
        expect(input.selectionStart).toBe(0);
        expect(input.selectionEnd).toBe('Maria Rossouw'.length);
      });
    });

    it('keeps the text that the user types after the next focus', async () => {
      const input = pickedInput();

      fireEvent.change(input, { target: { value: 'Maria Ros' } });
      input.focus();
      await new Promise(resolve => requestAnimationFrame(resolve));
      expect(input.selectionStart).toBe('Maria Ros'.length);
    });

    it('blurs a field that has focus when a pick comes', () => {
      render(<Controlled move={FIRST} />);

      const input = screen.getByRole<HTMLInputElement>('combobox');

      input.focus();
      expect(input).toHaveFocus();
      pick();
      expect(input).not.toHaveFocus();
    });

    it('selects the name on the next focus only, not on each focus', async () => {
      const input = pickedInput();

      input.focus();
      // The caret is already at the end before `select()` runs, so the wait also needs the start.
      await waitFor(() => {
        expect(input.selectionStart).toBe(0);
        expect(input.selectionEnd).toBe('Maria Rossouw'.length);
      });
      input.blur();
      input.setSelectionRange(3, 3);
      input.focus();
      await new Promise(resolve => requestAnimationFrame(resolve));
      expect(input.selectionStart).toBe(3);
      expect(input.selectionEnd).toBe(3);
    });

    it('lets a mouseup through once the user has typed after the select', async () => {
      const input = await focusSelected();

      fireEvent.change(input, { target: { value: 'Maria Ros' } });
      expect(fireEvent.mouseUp(input)).toBe(true);
    });

    // D3: iOS Safari can move the caret when the tap that focused the field ends.
    it('cancels the first mouseup after the select, so the tap keeps the name selected', async () => {
      const input = await focusSelected();

      expect(fireEvent.mouseUp(input)).toBe(false);
      expect(fireEvent.mouseUp(input)).toBe(true);
    });

    it('leaves the mouseup alone when the field is not selected on focus', () => {
      render(<Controlled move={FIRST} />);
      screen.getByRole('combobox').focus();
      expect(fireEvent.mouseUp(screen.getByRole('combobox'))).toBe(true);
    });

    it('leaves the mouseup alone after the field loses focus', async () => {
      const input = await focusSelected();

      input.blur();
      expect(fireEvent.mouseUp(input)).toBe(true);
    });

    // D5
    it('folds the open sheet when the pick shows a message', () => {
      render(<Controlled message pin={pinOf('p1')} />);
      fireEvent.click(grabber());
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
      pick();
      expect(grabber().getAttribute('aria-expanded')).toBe('false');
    });

    it('leaves the open sheet when the pick shows no message', () => {
      render(<Controlled move={FIRST} pin={pinOf('p1')} />);
      fireEvent.click(grabber());
      pick();
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
    });

    // D7
    it('expands the sheet when a pick opens a new Pin, with the popup in it', () => {
      const { rerender } = render(<Controlled />);

      expect(grabber().getAttribute('aria-expanded')).toBe('false');
      rerender(<Controlled pin={pinOf('p1')} />);
      expect(grabber().getAttribute('aria-expanded')).toBe('true');
      screen.getByTestId('popup-inline');
    });

    it('does not expand the sheet for a Pin that is open when the shell mounts', () => {
      render(<Controlled pin={pinOf('p1')} />);
      expect(grabber().getAttribute('aria-expanded')).toBe('false');
    });

    it('does not expand the sheet when the Pin closes', () => {
      const { rerender } = render(<Controlled pin={pinOf('p1')} />);

      fireEvent.click(grabber());
      fireEvent.click(grabber());
      rerender(<Controlled />);
      expect(grabber().getAttribute('aria-expanded')).toBe('false');
    });
  });

  it('gives the pick the SearchMap, and selects the name in the field', () => {
    const onPick = vi.fn<(map: SearchMap) => void>();

    render(<Controlled onPick={onPick} />);
    pick();

    const [map] = onPick.mock.calls[0];

    expect(map.lastDay).toBe(dayOf(new Date()));
    expect(map.mapDay).toBe(dayOf(new Date()));
    // The polity data has not loaded in this test.
    expect(map.polity({ latitude: -26, longitude: 28 })).toBeUndefined();

    const input = screen.getByRole<HTMLInputElement>('combobox');

    expect(input.value).toBe('Maria Rossouw');
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('Maria Rossouw'.length);
  });

  it('turns the Pins row on, sets the Map date and centres the map on a move', () => {
    handle.centreOn.mockClear();
    render(<Controlled move={FIRST} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Pins' }));
    expect(lastProps().visible[PINS_LAYER_ID]).toBe(false);
    pick();
    expect(lastProps().visible[PINS_LAYER_ID]).toBe(true);
    expect(lastProps().mapDay).toBe(FIRST.day);
    expect(handle.centreOn).toHaveBeenCalledOnce();
    expect(handle.centreOn).toHaveBeenCalledWith(
      FIRST.position,
      FIRST.onEnd,
      undefined
    );
  });

  // D4, D8, D9
  it('turns the Pins row on and keeps the Map date and the camera for a move with no parts', () => {
    handle.centreOn.mockClear();
    render(<Controlled move={{}} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Pins' }));
    pick();
    expect(lastProps().visible[PINS_LAYER_ID]).toBe(true);
    expect(lastProps().mapDay).toBe(dayOf(new Date()));
    expect(handle.centreOn).not.toHaveBeenCalled();
  });

  it('centres the map with no new Map date for a move with a position only', () => {
    handle.centreOn.mockClear();
    render(<Controlled move={{ position: [18.4, -33.9] }} />);
    pick();
    expect(lastProps().mapDay).toBe(dayOf(new Date()));
    expect(handle.centreOn).toHaveBeenCalledWith(
      [18.4, -33.9],
      undefined,
      undefined
    );
  });

  // PIN-10
  it('gives the zoom of a move to the map', () => {
    handle.centreOn.mockClear();
    render(<Controlled move={{ position: [16.5, -34.5], zoom: 6 }} />);
    pick();
    expect(handle.centreOn).toHaveBeenCalledWith([16.5, -34.5], undefined, 6);
  });

  it('lets the search set the Map date, as "Jump to" does', () => {
    let map: SearchMap | undefined;

    render(<Controlled onPick={value => (map = value)} />);
    pick();
    act(() => map!.setMapDay(FIRST.day!));
    expect(lastProps().mapDay).toBe(FIRST.day);
  });

  // D16
  it('tells the search of each Map date', () => {
    const onMapDay = vi.fn();

    render(<Controlled move={FIRST} onMapDay={onMapDay} />);
    expect(onMapDay).toHaveBeenLastCalledWith(dayOf(new Date()));
    pick();
    expect(onMapDay).toHaveBeenLastCalledWith(FIRST.day);
  });

  describe('the results', () => {
    const anna = [
      personResult('anna', 'Anna', 'Botha', '1860', '1930'),
    ] as ResultGroup['rows'];
    const onMapDay = vi.fn();
    const shell = (results: (map: SearchMap) => ResultGroup[]) => (
      <MapShell
        {...account}
        coverage={coverage}
        layers={[polityLayer, pinsLayer([])]}
        search={{
          disabled: false,
          empty: 'No people or places match',
          onChange: vi.fn(),
          onMapDay,
          onPick: () => ({ message: false }),
          results,
          value: 'Ros',
        }}
        sources={sources}
      />
    );

    it('asks the search for the groups again when the Map date moves', () => {
      const results = vi.fn<(map: SearchMap) => ResultGroup[]>(() => [group]);

      render(shell(results));

      const before = results.mock.calls.length;

      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(results.mock.calls.length).toBeGreaterThan(before);
      expect(results.mock.lastCall![0].mapDay).toBeLessThan(dayOf(new Date()));
    });

    it('lists the groups of the latest search', () => {
      const { rerender } = render(shell(() => [group]));

      fireEvent.change(screen.getByRole('combobox'), {
        target: { value: 'Ross' },
      });
      screen.getByText('Rossouw, Maria');
      rerender(shell(() => [{ heading: 'People', id: 'people', rows: anna }]));
      screen.getByText('Botha, Anna');
      expect(screen.queryByText('Rossouw, Maria')).toBeNull();
    });

    it('gives the pick the Map date that the user moved to', () => {
      const onPick = vi.fn<(map: SearchMap) => void>();

      render(<Controlled onPick={onPick} />);
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      pick();
      expect(onPick.mock.lastCall![0].mapDay).toBeLessThan(dayOf(new Date()));
    });
  });

  it('moves nothing when the pick gives no move', () => {
    handle.centreOn.mockClear();
    render(<Controlled />);
    pick();
    expect(lastProps().mapDay).toBe(dayOf(new Date()));
    expect(handle.centreOn).not.toHaveBeenCalled();
  });
});

// NFR-02
describe('the first load', () => {
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the loading card after 500 ms, with the bar at the share of files loaded', () => {
    renderMapShell();
    advance(499);
    expect(screen.queryByText('Loading the map')).toBeNull();
    advance(1);
    screen.getByText('Loading the map');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '0'
    );
    act(() => lastProps().onLoad({ done: 4, total: 5 }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '80'
    );
  });

  it('removes the card when the map is ready', () => {
    renderMapShell();
    advance(500);
    screen.getByText('Loading the map');
    act(() => lastProps().onLoad('ready'));
    expect(screen.queryByText('Loading the map')).toBeNull();
  });

  it('never shows the card for a map that is ready in less than 500 ms', () => {
    renderMapShell();
    act(() => lastProps().onLoad('ready'));
    advance(1000);
    expect(screen.queryByText('Loading the map')).toBeNull();
  });

  it('shows the card in place of the notice of a Map date with no borders', () => {
    renderMapShell({ coverage: [{ validFrom: asDay(1), validTo: asDay(2) }] });
    screen.getByText(/No borders are mapped for/);
    advance(500);
    screen.getByText('Loading the map');
    expect(screen.queryByText(/No borders are mapped for/)).toBeNull();
    // MAP-03
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('shows the card with the phone form on a phone', () => {
    const desktop = stubPhone();

    renderMapShell();
    advance(500);
    screen.getByText('Loading the map');
    expect(
      within(screen.getByRole('status')).getByText('Loading the map')
    ).toBeTruthy();
    expect(
      screen.getByRole('status').getAttribute('data-phone')
    ).not.toBeNull();
    desktop();
  });

  describe('a boundary file that fails', () => {
    it('removes the card and shows the toast, and a retry shows no card', () => {
      renderMapShell();
      advance(500);
      act(() => lastProps().lookupSource.onError());
      expect(screen.queryByText('Loading the map')).toBeNull();
      expect(screen.getByRole('alert').textContent).toContain(
        'The borders did not load.'
      );
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(handle.reload).toHaveBeenCalledWith('polities');
      expect(lastProps().lookupSource.attempt).toBe(1);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText('Loading the map')).toBeNull();
    });

    it('shows the toast again when the retry fails, and keeps it hidden after a dismiss', () => {
      renderMapShell();
      act(() => lastProps().lookupSource.onError());
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      act(() => lastProps().lookupSource.onError());
      fireEvent.keyDown(screen.getByRole('alert'), { key: 'Escape' });
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('shows the toast when the caller gives `false` for its own toast', () => {
      renderMapShell({ toast: false });
      act(() => lastProps().lookupSource.onError());
      expect(screen.getByRole('alert').textContent).toContain(
        'The borders did not load.'
      );
    });

    it('shows the toast only when no other toast shows', () => {
      renderMapShell({ toast: <p>Your pins did not load.</p> });
      act(() => lastProps().lookupSource.onError());
      screen.getByText('Your pins did not load.');
      expect(screen.queryByText('The borders did not load.')).toBeNull();
    });
  });
});
