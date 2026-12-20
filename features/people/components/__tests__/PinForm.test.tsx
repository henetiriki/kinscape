import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest';

import type { FixedPlace } from '@ks/features/people/components/types.ts';

import { QueryProvider } from '@ks/app/QueryProvider';
import {
  EVENT_OPTIONS,
  PRECISION_OPTIONS,
} from '@ks/features/people/components/pin-messages.ts';
import { PinForm } from '@ks/features/people/components/PinForm';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { parsePlaceId } from '@ks/lib/domain/ids/ids.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';
import { PLACE_PRECISIONS } from '@ks/lib/domain/places/schemas.mts';

// PIN-01, PIN-02, PIN-04, NFR-03. Data is synthetic.
const PERSON = {
  born: '1861',
  bornReading: 'In 1861',
  deceased: false,
  died: '1932',
  diedReading: 'In 1932',
  givenNames: 'Maria Magdalena',
  id: '01900000-0000-7000-8000-0000000000a1',
  maidenName: '',
  surname: 'du Toit',
  variants: [],
};

const fetchStub = vi.fn();

// The Map date of the boards, and a Polity on each side of 25°E.
const MAP = {
  mapDay: toDay('1901-06-14'),
  polity: ({ longitude }: { longitude: number }) =>
    longitude < 25 ? 'Cape Colony' : 'Orange Free State',
};

/** Answers `/data/places` with `places` and each other request with `people`. */
const answer = (people: unknown, places: unknown = []) =>
  fetchStub.mockImplementation(async (url: string) =>
    Response.json(url === '/data/places' ? places : people)
  );

const setup = (
  props: Partial<Parameters<typeof PinForm>[0]> = {},
  people: unknown = [PERSON],
  places: unknown = []
) => {
  answer(people, places);

  const handlers = {
    map: MAP,
    onCancel: vi.fn(),
    onSave: vi.fn(async () => ({ ok: true })),
    onSaved: vi.fn(),
    ...props,
  };

  render(
    <QueryProvider>
      <PinForm {...handlers} />
    </QueryProvider>
  );

  return handlers;
};

const POINT = { latitude: -28.74, longitude: 25.31 };
const NEXT_POINT = { latitude: -33.93, longitude: 18.42 };

const coordinates = () =>
  (screen.getByLabelText('Coordinates') as HTMLInputElement).value;

const ready = () => screen.findByRole('combobox', { name: 'Person' });

const fill = async (over: Record<string, string> = {}) => {
  const person = await ready();

  fireEvent.change(person, { target: { value: 'Maria' } });
  fireEvent.keyDown(person, { key: 'ArrowDown' });
  fireEvent.keyDown(person, { key: 'Enter' });
  fireEvent.change(screen.getByLabelText('Event type'), {
    target: { value: over.eventType ?? 'residence' },
  });
  fireEvent.change(screen.getByLabelText('Date'), {
    target: { value: over.date ?? 'FROM 1840 TO 1855' },
  });
  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: over.coordinates ?? '-33.93, 18.42' },
  });
  fireEvent.change(screen.getByLabelText('Address as recorded'), {
    target: { value: over.address ?? 'Farm Example, district Example' },
  });
};

const save = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => {
  fetchStub.mockReset();
  vi.stubGlobal('fetch', fetchStub);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderWithPoint = (point?: typeof POINT) => {
  answer([PERSON]);

  const props = {
    map: MAP,
    onCancel: vi.fn(),
    onSave: vi.fn(),
    onSaved: vi.fn(),
  };
  const form = (at?: typeof POINT) => (
    <QueryProvider>
      <PinForm {...props} point={at} />
    </QueryProvider>
  );
  const { rerender } = render(form(point));

  return (at?: typeof POINT) => rerender(form(at));
};

// PIN-01
it('shows the point in the coordinates field with 6 decimals, latitude first', async () => {
  renderWithPoint(POINT);
  await ready();
  expect(coordinates()).toBe('-28.740000, 25.310000');
});

// PIN-01
it('leaves the coordinates field empty when there is no point', async () => {
  renderWithPoint();
  await ready();
  expect(coordinates()).toBe('');
});

// PIN-01
it('changes only the coordinates when a new point arrives', async () => {
  const change = renderWithPoint(POINT);

  await fill({ address: 'Farm Example' });
  change(NEXT_POINT);
  expect(coordinates()).toBe('-33.930000, 18.420000');
  expect((screen.getByLabelText('Event type') as HTMLSelectElement).value).toBe(
    'residence'
  );
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe(
    'FROM 1840 TO 1855'
  );
  expect(
    (screen.getByLabelText('Address as recorded') as HTMLInputElement).value
  ).toBe('Farm Example');
});

// PIN-01
it('keeps typed coordinates when the point goes away, and lets the user type over a point', async () => {
  const change = renderWithPoint(POINT);

  await ready();
  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-30, 20' },
  });
  expect(coordinates()).toBe('-30, 20');
  change(undefined);
  expect(coordinates()).toBe('-30, 20');
});

const PLACE = {
  id: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  latitude: -29.12,
  longitude: 26.21,
  precision: 'farm',
} as const;

// PIN-01, PIN-06
it('fixes the point and the precision of an existing Place', async () => {
  setup({ place: PLACE });
  await ready();

  const field = screen.getByLabelText('Coordinates') as HTMLInputElement;
  const precision = screen.getByLabelText('Precision') as HTMLSelectElement;

  expect(field.value).toBe('-29.120000, 26.210000');
  expect(field.disabled).toBe(true);
  screen.getByText('This Place is fixed. You cannot change its point.');
  expect(precision.value).toBe('farm');
  expect(precision.disabled).toBe(true);
  screen.getByText('This is the precision of the Place.');
});

// PIN-01, PIN-06
it('saves a Pin with the existing Place and sends no coordinates', async () => {
  const onSave = vi.fn<(input: unknown) => Promise<{ ok: boolean }>>(
    async () => ({ ok: true })
  );
  const { onSaved } = setup({ onSave, place: PLACE });

  await fill({ coordinates: '' });
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalled());

  const sent = onSave.mock.calls[0]![0] as { place: Record<string, unknown> };

  expect(sent.place).toEqual({ id: PLACE.id, kind: 'existing' });
});

it('lists the Event types of the schema, after the empty choice', () => {
  expect(EVENT_OPTIONS.slice(1).map(({ value }) => value)).toEqual([
    ...EVENT_TYPES,
  ]);
  expect(EVENT_OPTIONS[0]).toEqual({
    label: 'Choose an event type',
    value: '',
  });
});

it('lists the Place precisions of the schema, with no empty choice', () => {
  expect(PRECISION_OPTIONS.map(({ value }) => value).sort()).toEqual(
    [...PLACE_PRECISIONS].sort()
  );
  expect(PRECISION_OPTIONS).toHaveLength(9);
});

it('shows the precision, the sources and the notes after the address', async () => {
  setup();
  await ready();

  const labels = [
    'Person',
    'Event type',
    'Date',
    'Coordinates',
    'Address as recorded',
    'Precision',
    'Sources',
    'Notes',
  ].map(name => screen.getByLabelText(name, { exact: true }));
  const order = Array.from(
    // eslint-disable-next-line testing-library/no-node-access -- the test checks the document order of the fields
    document.querySelectorAll('input, select, textarea')
  ).filter(node => labels.includes(node as HTMLElement));

  expect(order).toEqual(labels);
  expect((screen.getByLabelText('Precision') as HTMLSelectElement).value).toBe(
    'approximate'
  );
  expect(
    (screen.getByLabelText('Precision') as HTMLSelectElement).options
  ).toHaveLength(9);
  expect((screen.getByLabelText('Sources') as HTMLTextAreaElement).rows).toBe(
    2
  );
  expect((screen.getByLabelText('Notes') as HTMLTextAreaElement).rows).toBe(2);
});

it('saves the precision, the sources and the notes', async () => {
  const { onSave } = setup();

  await fill();
  fireEvent.change(screen.getByLabelText('Precision'), {
    target: { value: 'farm' },
  });
  fireEvent.change(screen.getByLabelText('Sources'), {
    target: { value: 'Deeds office, 1890' },
  });
  fireEvent.change(screen.getByLabelText('Notes'), {
    target: { value: 'Moved here after the war.' },
  });
  save();

  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(vi.mocked(onSave).mock.calls[0][0]).toMatchObject({
    notes: 'Moved here after the war.',
    place: { kind: 'new', precision: 'farm' },
    sources: 'Deeds office, 1890',
  });
});

it('saves "approximate" when the precision is left alone', async () => {
  const { onSave } = setup();

  await fill();
  save();

  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(vi.mocked(onSave).mock.calls[0][0]).toMatchObject({
    notes: '',
    place: { precision: 'approximate' },
    sources: '',
  });
});

it('shows an error and saves nothing for sources or notes over 10,000 characters', async () => {
  const { onSave } = setup();

  await fill();
  fireEvent.change(screen.getByLabelText('Sources'), {
    target: { value: 'x'.repeat(10_001) },
  });
  fireEvent.change(screen.getByLabelText('Notes'), {
    target: { value: 'y'.repeat(10_001) },
  });
  save();

  expect(
    await screen.findAllByText('Use 10,000 characters or fewer.')
  ).toHaveLength(2);
  expect(screen.getByLabelText('Sources').getAttribute('aria-invalid')).toBe(
    'true'
  );
  expect(screen.getByLabelText('Notes').getAttribute('aria-invalid')).toBe(
    'true'
  );
  expect(onSave).not.toHaveBeenCalled();
});

it('shows an error and saves nothing for a precision outside the nine', async () => {
  const { onSave } = setup();

  await fill();

  const precision = screen.getByLabelText('Precision') as HTMLSelectElement;

  precision.add(new Option('Planet', 'planet'));
  fireEvent.change(precision, { target: { value: 'planet' } });
  save();

  await screen.findByText('Choose a precision.');
  expect(precision.getAttribute('aria-invalid')).toBe('true');
  expect(onSave).not.toHaveBeenCalled();
});

it('saves nothing when "Cancel" follows filled fields', async () => {
  const { onCancel, onSave } = setup();

  await fill();
  fireEvent.change(screen.getByLabelText('Sources'), {
    target: { value: 'Deeds office' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onSave).not.toHaveBeenCalled();
});

it('shows the loading look until the Persons arrive, with the Save button off', async () => {
  fetchStub.mockImplementation(() => new Promise(() => {}));
  render(
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );

  expect(screen.getByRole('heading', { name: 'Add a pin' })).toBeInstanceOf(
    HTMLElement
  );
  expect(screen.getAllByTestId('loading-bar')).toHaveLength(11);
  for (const name of [
    'Address as recorded',
    'Coordinates',
    'Date',
    'Event type',
    'Notes',
    'Person',
    'Place name',
    'Precision',
    'Sources',
  ]) {
    screen.getByText(name, { selector: 'label, span' });
  }
  expect(
    screen.getByRole('form', { name: 'Add a pin' }).getAttribute('aria-busy')
  ).toBe('true');
  const save = screen.getByRole('button', {
    name: 'Save',
  }) as HTMLButtonElement;

  expect(save.disabled).toBe(true);
  expect(within(save).queryByRole('img', { hidden: true })).toBeNull();
  expect(screen.queryByRole('combobox')).toBeNull();
});

it('shows an alert and "Try again" when the Persons do not load, and loads them again', async () => {
  answer([PERSON]);
  fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));
  render(
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );

  expect((await screen.findByRole('alert')).textContent).toContain(
    "Couldn't load your people"
  );
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeInstanceOf(
    HTMLElement
  );

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await ready()).toBeInstanceOf(HTMLElement);
  // The Persons twice, and the Places once.
  expect(fetchStub).toHaveBeenCalledTimes(3);
});

it('shows the notice with a link to add a person when the Tree has none', async () => {
  setup({}, []);

  const link = await screen.findByRole('link', { name: 'Add a person' });

  expect(link.getAttribute('href')).toBe('/people/new');
  expect(screen.getByText('Add a person before you add a pin.')).toBeInstanceOf(
    HTMLElement
  );
  expect(screen.queryByRole('combobox', { name: 'Person' })).toBeNull();
});

it('shows the person error under the notice when a Tree with no Person is saved', async () => {
  const { onSave } = setup({}, []);

  await screen.findByText('No people yet');
  save();

  expect((await screen.findAllByRole('alert'))[0].textContent).toBe(
    'Choose a person.'
  );
  expect(onSave).not.toHaveBeenCalled();
});

it('shows each field error and saves nothing when the fields are empty', async () => {
  const { onSave } = setup();

  await ready();
  save();

  expect(await screen.findByText('Choose a person.')).toBeInstanceOf(
    HTMLElement
  );
  expect(screen.getByText('Choose an event type.')).toBeInstanceOf(HTMLElement);
  expect(screen.getByText('Enter a date.')).toBeInstanceOf(HTMLElement);
  expect(screen.getByText('Enter the coordinates.')).toBeInstanceOf(
    HTMLElement
  );
  expect(onSave).not.toHaveBeenCalled();
});

it.each([
  [
    '28°44′33″S 25°18′42″E',
    'Use decimal degrees, not degrees, minutes and seconds. For example -33.93, 18.42.',
  ],
  ['Cape Town', 'Use decimal degrees, such as -33.93, 18.42.'],
  ['-95, 18', 'Use decimal degrees, such as -33.93, 18.42.'],
])('shows the coordinate error for "%s"', async (coordinates, message) => {
  const { onSave } = setup();

  await fill({ coordinates });
  save();

  expect(await screen.findByText(message)).toBeInstanceOf(HTMLElement);
  expect(onSave).not.toHaveBeenCalled();
});

it('shows the error of a date that does not read, and of an address over 500 characters', async () => {
  const { onSave } = setup();

  await fill({ address: 'x'.repeat(501), date: '31 FEB 1850' });
  save();

  expect(
    await screen.findByText('Use 500 characters or fewer.')
  ).toBeInstanceOf(HTMLElement);
  expect(screen.getAllByText('February 1850 has 28 days.')).not.toHaveLength(0);
  expect(onSave).not.toHaveBeenCalled();
});

it('shows the live reading of "ABT 1850"', async () => {
  setup();

  fireEvent.change(await screen.findByLabelText('Date'), {
    target: { value: 'ABT 1850' },
  });

  expect(document.body.textContent).toContain('Reads as');
});

it('sends the checked input to onSave, then calls onSaved', async () => {
  const { onSave, onSaved } = setup();

  await fill();
  fireEvent.change(screen.getByLabelText('Precision'), {
    target: { value: 'farm' },
  });
  fireEvent.change(screen.getByLabelText('Sources'), {
    target: { value: 'Deeds office, 1890' },
  });
  fireEvent.change(screen.getByLabelText('Notes'), {
    target: { value: 'Moved here after the war.' },
  });
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

  const [[input]] = vi.mocked(onSave).mock.calls as unknown as [
    [
      {
        address: string;
        date: string;
        eventType: string;
        id: string;
        personId: string;
        place: Record<string, unknown>;
      },
    ],
  ];

  expect(input).toMatchObject({
    address: 'Farm Example, district Example',
    date: 'FROM 1840 TO 1855',
    eventType: 'residence',
    notes: 'Moved here after the war.',
    personId: PERSON.id,
    place: {
      kind: 'new',
      latitude: -33.93,
      longitude: 18.42,
      precision: 'farm',
    },
    sources: 'Deeds office, 1890',
  });
  expect(input.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(input.place.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(input.place.id).not.toBe(input.id);
});

it('turns Save off while the save runs', async () => {
  let finish: (value: { ok: boolean }) => void = () => {};
  const { onSave } = setup({
    onSave: vi.fn(
      () =>
        new Promise<{ ok: boolean }>(resolve => {
          finish = resolve;
        })
    ),
  });

  await fill();
  save();

  const busy = await screen.findByRole('button', { name: 'Saving…' });

  expect((busy as HTMLButtonElement).disabled).toBe(true);
  expect(busy.getAttribute('aria-busy')).toBe('true');
  expect(
    within(busy).getByRole('img', { hidden: true }).getAttribute('data-icon')
  ).toBe('spinner');
  fireEvent.submit(screen.getByRole('form', { name: 'Add a pin' }));
  expect(onSave).toHaveBeenCalledTimes(1);
  finish({ ok: true });
});

it('shows an alert and keeps the values when the save fails, and a retry sends the same ids', async () => {
  const { onSave, onSaved } = setup({
    onSave: vi.fn(async () => ({ ok: false })),
  });

  await fill();
  save();

  expect(await screen.findByText("Couldn't save the pin")).toBeInstanceOf(
    HTMLElement
  );
  expect((screen.getByLabelText('Coordinates') as HTMLInputElement).value).toBe(
    '-33.93, 18.42'
  );
  expect((screen.getByLabelText('Person') as HTMLInputElement).value).toBe(
    'Maria Magdalena du Toit'
  );
  expect(onSaved).not.toHaveBeenCalled();

  save();
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));

  const [first, second] = vi.mocked(onSave).mock.calls as unknown as [
    [{ id: string; place: { id: string } }],
    [{ id: string; place: { id: string } }],
  ];

  expect(second[0].id).toBe(first[0].id);
  expect(second[0].place.id).toBe(first[0].place.id);
});

it('shows the same alert when the save throws', async () => {
  setup({
    onSave: vi.fn(async () => {
      throw new Error('offline');
    }),
  });

  await fill();
  save();

  expect(await screen.findByText("Couldn't save the pin")).toBeInstanceOf(
    HTMLElement
  );
});

it('shows the alert and saves nothing when the Person id is not an id', async () => {
  const { onSave } = setup({}, [{ ...PERSON, id: 'not-an-id' }]);

  await fill();
  save();

  expect(await screen.findByText("Couldn't save the pin")).toBeInstanceOf(
    HTMLElement
  );
  expect(onSave).not.toHaveBeenCalled();
});

it('closes on Cancel and on Esc, and not on an Esc outside the panel', async () => {
  const { onCancel } = setup();

  await ready();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledTimes(1);

  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onCancel).toHaveBeenCalledTimes(2);

  fireEvent.keyDown(screen.getByLabelText('Coordinates'), { key: 'Escape' });
  expect(onCancel).toHaveBeenCalledTimes(3);

  const dialog = document.body.appendChild(document.createElement('div'));

  dialog.setAttribute('role', 'dialog');
  fireEvent.keyDown(dialog, { key: 'Escape' });
  fireEvent.keyDown(document.body, { key: 'Enter' });
  expect(onCancel).toHaveBeenCalledTimes(3);
  dialog.remove();

  // The dock date field and the map own an Esc that starts outside the panel.
  const outside = document.body.appendChild(document.createElement('input'));

  fireEvent.keyDown(outside, { key: 'Escape' });
  expect(onCancel).toHaveBeenCalledTimes(3);
  outside.remove();
});

it('leaves an Esc that closes the Person list to the list', async () => {
  const { onCancel } = setup();
  const person = await ready();

  fireEvent.change(person, { target: { value: 'Maria' } });
  fireEvent.keyDown(person, { key: 'Escape' });

  expect(onCancel).not.toHaveBeenCalled();
});

// PIN-02. The edit form.
const FIELDS = {
  address: '1 Church Street',
  date: '1850',
  eventType: 'baptism',
  latitude: -29.12,
  longitude: 26.21,
  notes: 'A note',
  personId: PERSON.id,
  precision: 'town',
  sources: 'A register',
  version: 2,
};

type EditQuery = NonNullable<Parameters<typeof PinForm>[0]['edit']>['query'];

const PIN_ID = '01900000-0000-7000-b000-0000000000d1';

const query = (over: Partial<EditQuery> = {}): EditQuery =>
  ({
    data: FIELDS as EditQuery['data'],
    isError: false,
    isFetching: false,
    isPending: false,
    refetch: vi.fn(),
    ...over,
  }) as EditQuery;

/** The Place of the edited Pin, at the point of `FIELDS`. */
const PLACE_ID = parsePlaceId('01900000-0000-7000-a000-0000000000c1')!;

const setupEdit = (
  over: Partial<EditQuery> = {},
  people: unknown = [PERSON],
  places: unknown = []
) =>
  setup(
    { edit: { id: PIN_ID, placeId: PLACE_ID, query: query(over) } },
    people,
    places
  );

it('shows the title "Edit a pin" and the values of the Pin', async () => {
  setupEdit();
  await ready();

  expect(screen.getByRole('heading', { name: 'Edit a pin' })).toBeInstanceOf(
    HTMLElement
  );
  expect((screen.getByLabelText('Person') as HTMLInputElement).value).toBe(
    'Maria Magdalena du Toit'
  );
  expect((screen.getByLabelText('Event type') as HTMLSelectElement).value).toBe(
    'baptism'
  );
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe(
    '1850'
  );
  expect(coordinates()).toBe('-29.120000, 26.210000');
  expect(
    (screen.getByLabelText('Address as recorded') as HTMLInputElement).value
  ).toBe('1 Church Street');
  expect((screen.getByLabelText('Sources') as HTMLTextAreaElement).value).toBe(
    'A register'
  );
  expect((screen.getByLabelText('Notes') as HTMLTextAreaElement).value).toBe(
    'A note'
  );
});

it('fixes the precision with its note while the point is unchanged, and frees both when it changes', async () => {
  setupEdit();
  await ready();

  const precision = () =>
    screen.getByLabelText('Precision') as HTMLSelectElement;

  expect(precision().value).toBe('town');
  expect(precision().disabled).toBe(true);
  expect(
    screen.getByText('This is the precision of the Place.')
  ).toBeInstanceOf(HTMLElement);
  expect(
    (screen.getByLabelText('Coordinates') as HTMLInputElement).disabled
  ).toBe(false);

  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-30, 20' },
  });
  expect(precision().disabled).toBe(false);
  expect(screen.queryByText('This is the precision of the Place.')).toBeNull();
});

it('shows the precision of the Place again when the typed point returns to the point of the Place', async () => {
  setupEdit();
  await ready();

  const precision = () =>
    screen.getByLabelText('Precision') as HTMLSelectElement;

  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-30, 20' },
  });
  fireEvent.change(precision(), { target: { value: 'farm' } });
  expect(precision().value).toBe('farm');
  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-29.12, 26.21' },
  });

  expect(precision().disabled).toBe(true);
  expect(precision().value).toBe('town');
});

it('counts a typed point that equals the point of the Place as unchanged, and a point with only the longitude changed as moved', async () => {
  setupEdit();
  await ready();

  const precision = () =>
    screen.getByLabelText('Precision') as HTMLSelectElement;

  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-29.12, 26.21' },
  });
  expect(precision().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-29.12, 26.5' },
  });
  expect(precision().disabled).toBe(false);
});

it('shows the loading look while the fields are pending, with Save off', async () => {
  setupEdit({ data: undefined, isPending: true });

  expect(screen.getByRole('heading', { name: 'Edit a pin' })).toBeInstanceOf(
    HTMLElement
  );
  expect(screen.getAllByTestId('loading-bar')).toHaveLength(11);
  const save = screen.getByRole('button', {
    name: 'Save',
  }) as HTMLButtonElement;

  expect(save.disabled).toBe(true);
  expect(within(save).queryByRole('img', { hidden: true })).toBeNull();
  expect(screen.queryByRole('combobox')).toBeNull();
});

it('shows the loading look until the Persons arrive, when the fields are there', () => {
  fetchStub.mockImplementation(() => new Promise(() => {}));
  render(
    <QueryProvider>
      <PinForm
        edit={{ id: PIN_ID, placeId: PLACE_ID, query: query() }}
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );

  expect(screen.getAllByTestId('loading-bar')).toHaveLength(11);
});

it('shows the Pin alert and asks again for the fields when they do not load', async () => {
  const refetch = vi.fn();

  setupEdit({ data: undefined, isError: true, refetch });

  expect((await screen.findByRole('alert')).textContent).toContain(
    "Couldn't load this Pin"
  );
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refetch).toHaveBeenCalledTimes(1);
  // The Persons and the Places loaded, so only the fields ask again.
  expect(fetchStub).toHaveBeenCalledTimes(2);
});

it('keeps the loading look while a failed query asks again', async () => {
  setupEdit({ data: undefined, isError: true, isFetching: true });

  expect(screen.getAllByTestId('loading-bar')).toHaveLength(11);
});

it('shows the Pin title when the fields and the Persons both fail, and asks again for both', async () => {
  const refetch = vi.fn();

  answer([PERSON]);
  fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));
  render(
    <QueryProvider>
      <PinForm
        edit={{
          id: PIN_ID,
          placeId: PLACE_ID,
          query: query({ data: undefined, isError: true, refetch }),
        }}
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );

  expect((await screen.findByRole('alert')).textContent).toContain(
    "Couldn't load this Pin"
  );
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refetch).toHaveBeenCalledTimes(1);
  // The fake query stays failed, so the alert stays; the Persons asked again.
  await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(3));
});

it('shows the Persons title when only the Persons fail, and asks again only for them', async () => {
  const refetch = vi.fn();

  answer([PERSON]);
  fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));
  render(
    <QueryProvider>
      <PinForm
        edit={{ id: PIN_ID, placeId: PLACE_ID, query: query({ refetch }) }}
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );

  expect((await screen.findByRole('alert')).textContent).toContain(
    "Couldn't load your people"
  );
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await ready()).toBeInstanceOf(HTMLElement);
  expect(refetch).not.toHaveBeenCalled();
});

it('saves an unchanged point as "stays" with the id and the version, and no precision', async () => {
  const { onSave, onSaved } = setupEdit();

  await ready();
  fireEvent.change(screen.getByLabelText('Date'), {
    target: { value: 'FROM 1840 TO 1845' },
  });
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(onSave).toHaveBeenCalledWith({
    address: '1 Church Street',
    date: 'FROM 1840 TO 1845',
    eventType: 'baptism',
    id: PIN_ID,
    notes: 'A note',
    personId: PERSON.id,
    place: { kind: 'stays' },
    sources: 'A register',
    version: 2,
  });
});

it('saves a changed point as a new point with the precision', async () => {
  const { onSave, onSaved } = setupEdit();

  await ready();
  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-33.93, 18.42' },
  });
  fireEvent.change(screen.getByLabelText('Precision'), {
    target: { value: 'farm' },
  });
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

  const [[input]] = vi.mocked(onSave).mock.calls as unknown as [
    [{ id: string; place: Record<string, unknown>; version: number }],
  ];

  expect(input.id).toBe(PIN_ID);
  expect(input.version).toBe(2);
  expect(input.place).toMatchObject({
    kind: 'new',
    latitude: -33.93,
    longitude: 18.42,
    precision: 'farm',
  });
  expect(input.place.id).toMatch(/^[0-9a-f-]{36}$/);
});

// PIN-10 (GEO.6 D8)
it('reads edit fields with no point as an add form does, and never sends "stays"', async () => {
  const unplaced = {
    ...FIELDS,
    latitude: undefined,
    longitude: undefined,
    precision: undefined,
  };
  const { onSave, onSaved } = setupEdit({
    data: unplaced as EditQuery['data'],
  });

  await ready();
  // The control starts on for a Pin with no Place (GEO.8). Turn it off for the Place fields.
  fireEvent.click(screen.getByRole('checkbox', { name: 'Place not known' }));
  expect(coordinates()).toBe('');
  expect((screen.getByLabelText('Precision') as HTMLSelectElement).value).toBe(
    'approximate'
  );
  expect(
    (screen.getByLabelText('Precision') as HTMLSelectElement).disabled
  ).toBe(false);
  save();
  await waitFor(() => expect(onSave).not.toHaveBeenCalled());

  fireEvent.change(screen.getByLabelText('Coordinates'), {
    target: { value: '-33.93, 18.42' },
  });
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(
    (vi.mocked(onSave).mock.calls[0] as unknown as [{ place: unknown }])[0]
      .place
  ).toMatchObject({ kind: 'new', latitude: -33.93, longitude: 18.42 });
});

it('keeps a point with more than six decimals at its Place until the text changes', async () => {
  const { onSave } = setupEdit({
    data: { ...FIELDS, latitude: -29.1234567 } as EditQuery['data'],
  });

  await ready();
  expect(coordinates()).toBe('-29.123457, 26.210000');
  expect(
    (screen.getByLabelText('Precision') as HTMLSelectElement).disabled
  ).toBe(true);
  save();

  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(
    (vi.mocked(onSave).mock.calls[0] as unknown as [{ place: unknown }])[0]
      .place
  ).toEqual({ kind: 'stays' });
});

it('saves the Person that the user picks', async () => {
  const other = {
    ...PERSON,
    givenNames: 'Anna',
    id: '01900000-0000-7000-8000-0000000000a2',
    surname: 'Example',
  };
  const { onSave } = setupEdit({}, [PERSON, other]);
  const person = await ready();

  fireEvent.change(person, { target: { value: 'Anna' } });
  fireEvent.keyDown(person, { key: 'ArrowDown' });
  fireEvent.keyDown(person, { key: 'Enter' });
  save();

  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(
    (vi.mocked(onSave).mock.calls[0] as unknown as [{ personId: string }])[0]
      .personId
  ).toBe(other.id);
});

it('shows the error of an invalid date and saves nothing', async () => {
  const { onSave } = setupEdit();

  await ready();
  fireEvent.change(screen.getByLabelText('Date'), {
    target: { value: '31 FEB 1850' },
  });
  save();

  expect(
    await screen.findAllByText('February 1850 has 28 days.')
  ).not.toHaveLength(0);
  expect(onSave).not.toHaveBeenCalled();
});

it('shows an alert and keeps the values when the edit save fails', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON]);

  vi.mocked(onSave).mockResolvedValue({ ok: false });
  await ready();
  fireEvent.change(screen.getByLabelText('Date'), {
    target: { value: '1851' },
  });
  save();

  expect(await screen.findByText("Couldn't save the pin")).toBeInstanceOf(
    HTMLElement
  );
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe(
    '1851'
  );
  expect(onSaved).not.toHaveBeenCalled();
});

// EXP-04, PIN-01, M3.3.12. The Places are synthetic. Rietfontein lies west of 25°E (Cape Colony).
const named = (
  id: string,
  name: string,
  at: [number, number],
  precision: 'farm' | 'town' = 'farm'
) => ({
  id,
  latitude: at[0],
  longitude: at[1],
  names: [{ name }],
  precision,
  version: 1,
});
const RIET_ID = '01900000-0000-7000-a000-0000000000c2';
const RIETKUIL_ID = '01900000-0000-7000-a000-0000000000c3';
const RIETFONTEIN = named(RIET_ID, 'Rietfontein', [-30.55, 24.35]);
const RIETKUIL = named(RIETKUIL_ID, 'Rietkuil', [-29.5, 26.1]);
const EXAMPLE_FARM = named(PLACE_ID, 'Example Farm', [-29.12, 26.21], 'town');
const FIXED: FixedPlace = {
  id: PLACE_ID,
  latitude: -29.12,
  longitude: 26.21,
  precision: 'farm',
};

const placeField = () =>
  screen.getByLabelText('Place name') as HTMLInputElement;
const placeReady = () =>
  waitFor(() => expect(placeField().disabled).toBe(false));
const typePlace = async (text: string) => {
  await ready();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: text } });
};
/** The rows of the Places list. The form has other options, such as the event types. */
const placeRows = () =>
  within(screen.getByRole('listbox', { name: 'Places' })).getAllByRole(
    'option'
  );
const pickRow = (name: string) =>
  fireEvent.click(
    within(placeRows().find(row => row.textContent!.includes(name))!).getByRole(
      'button'
    )
  );
const precisionField = () =>
  screen.getByLabelText('Precision') as HTMLSelectElement;
const coordinatesField = () =>
  screen.getByLabelText('Coordinates') as HTMLInputElement;
const placeSaved = (onSave: (input: unknown) => Promise<{ ok: boolean }>) =>
  (
    vi.mocked(onSave).mock.calls[0] as unknown as [
      { place: Record<string, unknown> },
    ]
  )[0].place;

/** Fills what a fixed Place leaves to the user: the Person, the event type and the date. */
const fillFixed = async () => {
  const person = await ready();

  fireEvent.change(person, { target: { value: 'Maria' } });
  fireEvent.keyDown(person, { key: 'ArrowDown' });
  fireEvent.keyDown(person, { key: 'Enter' });
  fireEvent.change(screen.getByLabelText('Event type'), {
    target: { value: 'residence' },
  });
  fireEvent.change(screen.getByLabelText('Date'), {
    target: { value: '1850' },
  });
};

it('lists a named Place with its precision and its Polity on the Map date', async () => {
  setup({}, [PERSON], [RIETFONTEIN, RIETKUIL, EXAMPLE_FARM]);
  await typePlace('Riet');

  expect(placeRows()).toHaveLength(2);
  within(placeRows()[0]!).getByText('Rietfontein');
  within(placeRows()[0]!).getByText('Farm · Cape Colony');
  within(placeRows()[1]!).getByText('Farm · Orange Free State');
});

it('lists 5 rows and the "more" line', async () => {
  setup(
    {},
    [PERSON],
    Array.from({ length: 7 }, (_, index) =>
      named(`place-${index}`, `Riet ${index}`, [-30, 24])
    )
  );
  await typePlace('Riet');

  expect(placeRows()).toHaveLength(5);
  screen.getByText('2 more: type more letters');
});

it('says "No places match" for a Tree with no named Places', async () => {
  setup();
  await typePlace('Riet');
  expect(screen.getByText('No places match')).toBeInstanceOf(HTMLElement);
});

it('pick: shows the helper and fixes Coordinates and Precision to the Place', async () => {
  setup({}, [PERSON], [RIETFONTEIN]);
  await typePlace('Riet');
  pickRow('Rietfontein');

  expect(placeField().value).toBe('Rietfontein');
  screen.getByText('Farm · Cape Colony');
  expect(coordinatesField().value).toBe('-30.550000, 24.350000');
  expect(coordinatesField().disabled).toBe(true);
  expect(precisionField().value).toBe('farm');
  expect(precisionField().disabled).toBe(true);
  screen.getByText('This is the precision of the Place.');
});

it('pick and Save: saves the existing Place and no new point', async () => {
  const { onSave, onSaved } = setup({}, [PERSON], [RIETFONTEIN]);

  await fill();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'Riet' } });
  pickRow('Rietfontein');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ id: RIET_ID, kind: 'existing' });
});

it('an edit of the text drops the pick and restores Coordinates and Precision (D2)', async () => {
  setup({ point: POINT }, [PERSON], [RIETFONTEIN]);
  await typePlace('Riet');
  pickRow('Rietfontein');
  fireEvent.change(placeField(), { target: { value: 'Rietfontei' } });

  expect(coordinatesField().value).toBe('-28.740000, 25.310000');
  expect(coordinatesField().disabled).toBe(false);
  expect(precisionField().value).toBe('approximate');
  expect(precisionField().disabled).toBe(false);
  screen.getByText('A new Place named Rietfontei');
});

it('a map click during a pick drops the pick, so Coordinates shows the clicked point (D2)', async () => {
  answer([PERSON], [RIETFONTEIN]);

  const props = {
    map: MAP,
    onCancel: vi.fn(),
    onSave: vi.fn(),
    onSaved: vi.fn(),
  };
  const form = (point: typeof POINT) => (
    <QueryProvider>
      <PinForm {...props} point={point} />
    </QueryProvider>
  );
  const { rerender } = render(form(POINT));

  await typePlace('Riet');
  pickRow('Rietfontein');
  expect(coordinatesField().value).toBe('-30.550000, 24.350000');

  rerender(form(NEXT_POINT));

  expect(coordinatesField().value).toBe('-33.930000, 18.420000');
  expect(coordinatesField().disabled).toBe(false);
  expect(precisionField().disabled).toBe(false);
  screen.getByText('A new Place named Rietfontein');
});

// EXP-04, M3.3.13
it('saves a typed text with no pick as a new point with that name, and says so in the helper', async () => {
  const { onSave, onSaved } = setup({}, [PERSON], [RIETFONTEIN]);

  await fill();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: ' Somewhere ' } });
  screen.getByText('A new Place named Somewhere');
  screen.getByText('No places match');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toMatchObject({
    kind: 'new',
    latitude: -33.93,
    longitude: 18.42,
    name: 'Somewhere',
  });
});

// EXP-04, M3.3.13
it('keeps the list of matches open under the helper of a new Place', async () => {
  setup({}, [PERSON], [RIETFONTEIN, RIETKUIL]);
  await typePlace('Riet');

  screen.getByText('A new Place named Riet');
  expect(placeRows()).toHaveLength(2);
});

// EXP-04, M3.3.13
it('saves no name for an empty text or a text of spaces, and shows no helper', async () => {
  const { onSave, onSaved } = setup({}, [PERSON], [RIETFONTEIN]);

  await fill();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: '  ' } });
  expect(screen.queryByText(/A new Place named/)).toBeNull();
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).not.toHaveProperty('name');
});

// EXP-04, M3.3.13
it('shows the error and saves nothing for a name of 201 characters, and saves 200', async () => {
  const { onSave, onSaved } = setup({}, [PERSON], [RIETFONTEIN]);

  await fill();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'x'.repeat(201) } });
  save();

  await screen.findByText('Use 200 characters or fewer.');
  expect(onSave).not.toHaveBeenCalled();

  fireEvent.change(placeField(), { target: { value: 'x'.repeat(200) } });
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toMatchObject({ name: 'x'.repeat(200) });
});

it('shows no helper for an emptied field', async () => {
  setup({}, [PERSON], [RIETFONTEIN]);
  await typePlace('Riet');
  fireEvent.change(placeField(), { target: { value: '  ' } });
  expect(screen.queryByText(/A new Place named/)).toBeNull();
});

it('Fixed Place with a name: shows it as text on the Map date, and saves "existing"', async () => {
  const { onSave, onSaved } = setup({ place: FIXED }, [PERSON], [EXAMPLE_FARM]);

  await fillFixed();
  await screen.findByText('Example Farm');
  expect(screen.queryByRole('combobox', { name: 'Place name' })).toBeNull();
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ id: PLACE_ID, kind: 'existing' });
});

// EXP-04, M3.3.13
it('Fixed Place with no name: an editable field with the helper "Name this place"', async () => {
  setup({ place: FIXED });
  await ready();
  await placeReady();

  expect(placeField().value).toBe('');
  expect(placeField().readOnly).toBe(false);
  expect(screen.queryByRole('combobox', { name: 'Place name' })).toBeNull();
  screen.getByText('Name this place');
});

// EXP-04, M3.3.13
it('Fixed Place with no name: saves the text as the name of the existing Place', async () => {
  const { onSave, onSaved } = setup({ place: FIXED }, [PERSON], [RIETFONTEIN]);

  await fillFixed();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: ' Rietfontein ' } });
  screen.getByText('Name this place');
  expect(screen.queryByRole('listbox')).toBeNull();
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({
    id: PLACE_ID,
    kind: 'existing',
    name: 'Rietfontein',
  });
});

// EXP-04, M3.3.13
it('Fixed Place with no name: an empty text saves no name', async () => {
  const { onSave, onSaved } = setup({ place: FIXED });

  await fillFixed();
  await placeReady();
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ id: PLACE_ID, kind: 'existing' });
});

// EXP-04, M3.3.13
it('Fixed Place with no name: shows the error and saves nothing for 201 characters', async () => {
  const { onSave } = setup({ place: FIXED });

  await fillFixed();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'x'.repeat(201) } });
  save();

  await screen.findByText('Use 200 characters or fewer.');
  expect(onSave).not.toHaveBeenCalled();
});

it('Fixed Place with a name: a disabled empty field while the Places load (D6)', async () => {
  fetchStub.mockImplementation(async (url: string) =>
    url === '/data/places' ? new Promise(() => {}) : Response.json([PERSON])
  );
  render(
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
        place={FIXED}
      />
    </QueryProvider>
  );
  await ready();

  expect(placeField().disabled).toBe(true);
  expect(placeField().value).toBe('');
});

it('Fixed Place with a name: a disabled field after a failed load of the Places (D6)', async () => {
  fetchStub.mockImplementation(async (url: string) =>
    url === '/data/places'
      ? new Response(null, { status: 401 })
      : Response.json([PERSON])
  );
  render(
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
        place={FIXED}
      />
    </QueryProvider>
  );
  await ready();

  await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(2));
  expect(placeField().disabled).toBe(true);
});

it('Fixed Place renamed: shows the name on the Map date (D4)', async () => {
  const renamed = {
    ...EXAMPLE_FARM,
    names: [
      { name: 'Port Elizabeth', to: { date1: '2021' } },
      { from: { date1: '2021' }, name: 'Gqeberha' },
    ],
  };

  setup(
    { map: { ...MAP, mapDay: toDay('2022-06-01') }, place: FIXED },
    [PERSON],
    [renamed]
  );
  expect(await screen.findByText('Gqeberha')).toBeInstanceOf(HTMLElement);
});

it('disables the field while the Places load, and keeps Coordinates enabled (D6)', async () => {
  fetchStub.mockImplementation(async (url: string) =>
    url === '/data/places' ? new Promise(() => {}) : Response.json([PERSON])
  );
  render(
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );
  await ready();

  expect(placeField().disabled).toBe(true);
  expect(coordinatesField().disabled).toBe(false);
});

it('disables the field after a failed load of the Places (D6)', async () => {
  fetchStub.mockImplementation(async (url: string) =>
    url === '/data/places'
      ? new Response(null, { status: 401 })
      : Response.json([PERSON])
  );
  render(
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );
  await ready();

  await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(2));
  expect(placeField().disabled).toBe(true);
  expect(coordinatesField().disabled).toBe(false);
});

it('Edit: shows the name and the helper of the Place of the Pin', async () => {
  setupEdit({}, [PERSON], [EXAMPLE_FARM]);
  await ready();

  await waitFor(() => expect(placeField().value).toBe('Example Farm'));
  screen.getByText('Town or city · Orange Free State');
});

// EXP-04, M3.3.13 (D1 A, D7 A)
it('Edit: a Pin at a Place with no name shows an empty field and the helper "Name this place"', async () => {
  setupEdit({}, [PERSON], [RIETFONTEIN]);
  await ready();
  await placeReady();

  expect(placeField().value).toBe('');
  screen.getByText('Name this place');
});

// EXP-04, M3.3.13 (D1 A)
it('Edit: the text names the Place with no name, and the helper stays', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON], [RIETFONTEIN]);

  await ready();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'Rietfontein' } });
  screen.getByText('Name this place');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ kind: 'stays', name: 'Rietfontein' });
});

// EXP-04, M3.3.13 (D1 A)
it('Edit: a moved point with a text saves a new Place with that name', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON], [RIETFONTEIN]);

  await ready();
  await placeReady();
  fireEvent.change(coordinatesField(), { target: { value: '-30, 20' } });
  fireEvent.change(placeField(), { target: { value: 'Rietfontein' } });
  screen.getByText('A new Place named Rietfontein');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toMatchObject({
    kind: 'new',
    latitude: -30,
    longitude: 20,
    name: 'Rietfontein',
  });
});

// EXP-04, M3.3.13 (D1 A)
it('Edit: the text of a Pin at a named Place sends no name', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON], [EXAMPLE_FARM]);

  await ready();
  await waitFor(() => expect(placeField().value).toBe('Example Farm'));
  fireEvent.change(placeField(), { target: { value: 'Other' } });
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ kind: 'stays' });
});

// EXP-04, M3.3.13
it('Edit: shows the error and saves nothing for a name of 201 characters', async () => {
  const { onSave } = setupEdit({}, [PERSON], [RIETFONTEIN]);

  await ready();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'x'.repeat(201) } });
  save();

  await screen.findByText('Use 200 characters or fewer.');
  expect(onSave).not.toHaveBeenCalled();
});

it('Edit: a pick of another Place moves the Pin to it', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON], [EXAMPLE_FARM, RIETKUIL]);

  await ready();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'Rietk' } });
  pickRow('Rietkuil');
  expect(coordinatesField().value).toBe('-29.500000, 26.100000');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ id: RIETKUIL_ID, kind: 'existing' });
});

it('Edit: a pick of the own Place of the Pin sends "stays", also after the point moved', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON], [EXAMPLE_FARM]);

  await ready();
  await placeReady();
  fireEvent.change(coordinatesField(), { target: { value: '-30, 20' } });
  fireEvent.change(placeField(), { target: { value: 'Example' } });
  pickRow('Example Farm');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ kind: 'stays' });
});

it('Edit: a Place id that does not match the point of the fields shows no name, and a pick of that Place moves the Pin', async () => {
  // Another tab moved the Pin from Rietfontein to the point of FIELDS, and the map cache is stale.
  const { onSave, onSaved } = setup(
    {
      edit: {
        id: PIN_ID,
        placeId: parsePlaceId(RIET_ID)!,
        query: query(),
      },
    },
    [PERSON],
    [RIETFONTEIN]
  );

  await ready();
  await placeReady();
  expect(placeField().value).toBe('');
  fireEvent.change(placeField(), { target: { value: 'Riet' } });
  pickRow('Rietfontein');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ id: RIET_ID, kind: 'existing' });
});

it('Edit: text with no pick changes nothing', async () => {
  const { onSave, onSaved } = setupEdit({}, [PERSON], [EXAMPLE_FARM]);

  await ready();
  await waitFor(() => expect(placeField().value).toBe('Example Farm'));
  fireEvent.change(placeField(), { target: { value: 'Other' } });
  screen.getByText('Pick a place from the list');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ kind: 'stays' });
});

it('Edit: a move of Coordinates empties the field, and the Place point brings the name back (D5)', async () => {
  setupEdit({}, [PERSON], [EXAMPLE_FARM]);
  await ready();
  await waitFor(() => expect(placeField().value).toBe('Example Farm'));

  fireEvent.change(coordinatesField(), { target: { value: '-30, 20' } });
  expect(placeField().value).toBe('');
  expect(screen.queryByText('Town or city · Orange Free State')).toBeNull();

  fireEvent.change(coordinatesField(), { target: { value: '-29.12, 26.21' } });
  expect(placeField().value).toBe('Example Farm');
});

// PIN-01, PIN-02, EXP-04. The new tests below pin the copy, the attributes and the state changes.
it('lists the label of each Event type and of each Place precision', async () => {
  setup();
  await ready();

  const labels = (name: string) =>
    within(screen.getByLabelText(name))
      .getAllByRole('option')
      .map(option => option.textContent);

  expect(labels('Event type')).toEqual([
    'Choose an event type',
    'Birth',
    'Baptism or christening',
    'Residence',
    'Marriage',
    'Divorce',
    'Death',
    'Burial',
    'Land ownership',
    'Occupation',
    'Other',
  ]);
  expect(labels('Precision')).toEqual([
    'Street address',
    'Building',
    'Erf',
    'Farm',
    'Suburb',
    'Town or city',
    'District',
    'Province',
    'Approximate',
  ]);
});

it('shows the helper of the date and of the coordinates, and turns off the spell check of the coordinates', async () => {
  setup();
  await ready();

  screen.getByText('For example 1850, ABT 1850 or BET 1850 AND 1855.');
  screen.getByText('In decimal degrees, such as -33.93, 18.42.');
  expect(coordinatesField().getAttribute('spellcheck')).toBe('false');
});

it('turns off the spell check of the name of a fixed Place with no name', async () => {
  setup({ place: FIXED });
  await ready();
  await placeReady();

  expect(placeField().getAttribute('spellcheck')).toBe('false');
});

it('marks the form busy only while it loads or saves', async () => {
  setup();
  await ready();

  expect(
    screen.getByRole('form', { name: 'Add a pin' }).hasAttribute('aria-busy')
  ).toBe(false);
});

it('stops the browser from sending the form', async () => {
  const sent: boolean[] = [];
  const onSubmit = (event: Event) => sent.push(event.defaultPrevented);

  setup();
  await ready();
  document.addEventListener('submit', onSubmit);
  onTestFinished(() => document.removeEventListener('submit', onSubmit));
  save();

  expect(sent).toEqual([true]);
});

it('calls the latest onCancel on Esc', async () => {
  answer([PERSON]);

  const first = vi.fn();
  const second = vi.fn();
  const form = (onCancel: () => void) => (
    <QueryProvider>
      <PinForm
        map={MAP}
        onCancel={onCancel}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );
  const { rerender } = render(form(first));

  await ready();
  rerender(form(second));
  fireEvent.keyDown(document.body, { key: 'Escape' });

  expect(second).toHaveBeenCalledTimes(1);
  expect(first).not.toHaveBeenCalled();
});

it('keeps the loading look while the fields are pending after the Persons arrive, then shows their point', async () => {
  answer([PERSON]);

  const form = (over: Partial<EditQuery>) => (
    <QueryProvider>
      <PinForm
        edit={{ id: PIN_ID, placeId: PLACE_ID, query: query(over) }}
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );
  const { rerender } = render(form({ data: undefined, isPending: true }));

  // The Persons and the Places load while the fields are still pending.
  await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(2));
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20));
  });
  expect(screen.getAllByTestId('loading-bar')).toHaveLength(11);
  rerender(form({}));
  await ready();

  expect(coordinates()).toBe('-29.120000, 26.210000');
});

it('keeps the loading look while a failed query of the fields asks again after the Persons arrive', async () => {
  setupEdit({ data: undefined, isError: true, isFetching: true });

  // The Persons and the Places load while the fields ask again.
  await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(2));
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20));
  });

  expect(screen.getAllByTestId('loading-bar')).toHaveLength(11);
});

it('counts a point with only the latitude changed as moved', async () => {
  setupEdit();
  await ready();

  fireEvent.change(coordinatesField(), { target: { value: '-30, 26.21' } });

  expect(precisionField().disabled).toBe(false);
});

it('hides the failed alert when a retry saves', async () => {
  const onSave = vi
    .fn<(input: unknown) => Promise<{ ok: boolean }>>()
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({ ok: true });
  const { onSaved } = setup({ onSave });

  await fill();
  save();
  await screen.findByText("Couldn't save the pin");
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(screen.queryByText("Couldn't save the pin")).toBeNull();
});

// EXP-04. Another Place can lie at the point of the Pin: a pick of it moves the Pin to that Place.
it('Edit: a pick of another Place at the same point moves the Pin to it', async () => {
  const annexId = '01900000-0000-7000-a000-0000000000c4';
  const annex = named(annexId, 'Example Annex', [-29.12, 26.21]);
  const { onSave, onSaved } = setupEdit({}, [PERSON], [EXAMPLE_FARM, annex]);

  await ready();
  await placeReady();
  fireEvent.change(placeField(), { target: { value: 'Example An' } });
  pickRow('Example Annex');
  save();

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(placeSaved(onSave)).toEqual({ id: annexId, kind: 'existing' });
});

it('asks for no pick when the text is only spaces', async () => {
  setup({}, [PERSON], [RIETFONTEIN]);
  await typePlace('Riet');
  fireEvent.change(placeField(), { target: { value: '  ' } });
  expect(screen.queryByText('Pick a place from the list')).toBeNull();
});

it('Edit: shows no helper after the user empties the field of a named Place', async () => {
  setupEdit({}, [PERSON], [EXAMPLE_FARM]);
  await ready();
  await waitFor(() => expect(placeField().value).toBe('Example Farm'));

  fireEvent.change(placeField(), { target: { value: '' } });

  expect(screen.queryByText('Pick a place from the list')).toBeNull();
  expect(screen.queryByText('Town or city · Orange Free State')).toBeNull();
});

it('keeps a pick when the point of the map click goes away', async () => {
  answer([PERSON], [RIETFONTEIN]);

  const props = {
    map: MAP,
    onCancel: vi.fn(),
    onSave: vi.fn(),
    onSaved: vi.fn(),
  };
  const { rerender } = render(
    <QueryProvider>
      <PinForm {...props} point={POINT} />
    </QueryProvider>
  );

  await typePlace('Riet');
  pickRow('Rietfontein');
  rerender(
    <QueryProvider>
      <PinForm {...props} />
    </QueryProvider>
  );

  expect(coordinatesField().value).toBe('-30.550000, 24.350000');
  expect(coordinatesField().disabled).toBe(true);
});

// PIN-01, PIN-02 (GEO.4). The suggestion is synthetic.
const SUGGESTION = {
  latitude: -32.25,
  longitude: 24.54,
  name: 'Example Farm',
  precision: 'town',
  town: 'Example Town',
} as const;

const lookUpSetup = (
  props: Partial<Parameters<typeof PinForm>[0]> = {},
  places: unknown = []
) => {
  const onLookUp = vi.fn(async () => ({
    ok: true as const,
    value: [SUGGESTION],
  }));
  const showPoint = vi.fn();
  const handlers = setup({ onLookUp, showPoint, ...props }, [PERSON], places);

  return { ...handlers, onLookUp, showPoint };
};

const lookUpButton = () => screen.getByRole('button', { name: 'Look up' });
const addressField = () =>
  screen.getByRole('combobox', { name: 'Address as recorded' });
/** Types an address, presses Look up and picks the first row. */
const lookUpPick = async () => {
  fireEvent.change(addressField(), { target: { value: 'Example Farm' } });
  fireEvent.click(lookUpButton());
  await screen.findByRole('listbox', { name: 'Address matches' });
  fireEvent.keyDown(addressField(), { key: 'Enter' });
};

it('fills Coordinates and Precision on a Look up pick, keeps the address and shows the point', async () => {
  const { showPoint } = lookUpSetup();

  await ready();
  await lookUpPick();

  expect(coordinatesField().value).toBe('-32.250000, 24.540000');
  expect(coordinatesField().disabled).toBe(false);
  expect(precisionField().value).toBe('town');
  expect(precisionField().disabled).toBe(false);
  expect((addressField() as HTMLInputElement).value).toBe('Example Farm');
  expect(showPoint).toHaveBeenCalledWith([24.54, -32.25]);
});

it('lets the user edit Coordinates and Precision after a pick', async () => {
  lookUpSetup();
  await ready();
  await lookUpPick();
  fireEvent.change(coordinatesField(), { target: { value: '-30, 20' } });
  fireEvent.change(precisionField(), { target: { value: 'farm' } });

  expect(coordinatesField().value).toBe('-30, 20');
  expect(precisionField().value).toBe('farm');
});

it('empties the Place name field on a Look up pick, and a Place name pick then wins', async () => {
  lookUpSetup({}, [RIETFONTEIN]);
  await typePlace('Riet');
  pickRow('Rietfontein');
  expect(coordinatesField().disabled).toBe(true);

  await lookUpPick();
  expect(placeField().value).toBe('');
  expect(coordinatesField().value).toBe('-32.250000, 24.540000');
  expect(coordinatesField().disabled).toBe(false);

  await typePlace('Riet');
  pickRow('Rietfontein');
  expect(coordinatesField().value).toBe('-30.550000, 24.350000');
  expect(coordinatesField().disabled).toBe(true);
  expect(precisionField().value).toBe('farm');
});

it('saves a new Place at the point of a Look up pick', async () => {
  const onSave = vi.fn<(input: unknown) => Promise<{ ok: boolean }>>(
    async () => ({ ok: true })
  );
  const { onSaved } = lookUpSetup({ onSave });

  await fillFixed();
  await lookUpPick();
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalled());

  expect(placeSaved(onSave)).toMatchObject({
    kind: 'new',
    latitude: -32.25,
    longitude: 24.54,
    precision: 'town',
  });
  expect(placeSaved(onSave)).not.toHaveProperty('name');
});

it('disables Look up for a fixed Place', async () => {
  lookUpSetup({ place: FIXED });
  await ready();
  fireEvent.change(addressField(), { target: { value: 'Example Farm' } });
  expect((lookUpButton() as HTMLButtonElement).disabled).toBe(true);
});

// PIN-01 (GEO.5 item 8)
const editLookUp = () =>
  lookUpSetup({ edit: { id: PIN_ID, placeId: PLACE_ID, query: query() } });

it('shows Look up in the edit form, with the saved address', async () => {
  editLookUp();
  await ready();
  expect((addressField() as HTMLInputElement).value).toBe('1 Church Street');
  expect((lookUpButton() as HTMLButtonElement).disabled).toBe(false);
});

// PIN-01 (GEO.5 D8)
it('empties the Place name field on a pick in the edit form, and a save gives the Pin a new Place', async () => {
  const onSave = vi.fn<(input: unknown) => Promise<{ ok: boolean }>>(
    async () => ({ ok: true })
  );
  const { onSaved, showPoint } = lookUpSetup({
    edit: { id: PIN_ID, placeId: PLACE_ID, query: query() },
    onSave,
  });

  await ready();
  await lookUpPick();
  expect(placeField().value).toBe('');
  expect(coordinatesField().value).toBe('-32.250000, 24.540000');
  expect(showPoint).toHaveBeenCalledWith([24.54, -32.25]);
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalled());

  expect(placeSaved(onSave)).toMatchObject({
    kind: 'new',
    latitude: -32.25,
    longitude: 24.54,
    precision: 'town',
  });
});

// PIN-01, EXP-04 (GEO.5 item 4, D2, D10)
const useThisName = () =>
  screen.queryByRole('button', { name: 'Use this name' });

it('shows "Use this name" after a pick, and a press fills the Place name field', async () => {
  lookUpSetup();
  await ready();
  expect(useThisName()).toBeNull();
  await lookUpPick();
  fireEvent.click(useThisName()!);

  expect(placeField().value).toBe('Example Farm');
  expect(useThisName()).toBeNull();
});

it('saves the used name as the name of the new Place, with no dates', async () => {
  const onSave = vi.fn<(input: unknown) => Promise<{ ok: boolean }>>(
    async () => ({ ok: true })
  );
  const { onSaved } = lookUpSetup({ onSave });

  await fillFixed();
  await lookUpPick();
  fireEvent.click(useThisName()!);
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalled());

  expect(placeSaved(onSave)).toMatchObject({
    kind: 'new',
    name: 'Example Farm',
  });
  expect(placeSaved(onSave)).not.toHaveProperty('from');
});

it('hides "Use this name" while the Place name field has text', async () => {
  lookUpSetup({}, [RIETFONTEIN]);
  await ready();
  await lookUpPick();
  await typePlace('Riet');
  expect(useThisName()).toBeNull();
});

it('hides "Use this name" when the point is no longer the pick point, and when a Place name pick replaces it', async () => {
  lookUpSetup({}, [RIETFONTEIN]);
  await ready();
  await lookUpPick();
  fireEvent.change(coordinatesField(), { target: { value: '-30, 20' } });
  expect(useThisName()).toBeNull();

  await lookUpPick();
  expect(useThisName()).not.toBeNull();
  await typePlace('Riet');
  pickRow('Rietfontein');
  expect(useThisName()).toBeNull();
});

it('shows "Use this name" in the edit form after a pick', async () => {
  editLookUp();
  await ready();
  await lookUpPick();
  expect(useThisName()).not.toBeNull();
});

it('shows no Look up with no lookup action', async () => {
  setup();
  await ready();
  expect(screen.queryByRole('button', { name: 'Look up' })).toBeNull();
});

it('picks with no map callback', async () => {
  lookUpSetup({ showPoint: undefined });
  await ready();
  await lookUpPick();
  expect(coordinatesField().value).toBe('-32.250000, 24.540000');
});

// PIN-10 (GEO.8). The "Place not known" control.
const control = () =>
  screen.getByRole('checkbox', { name: 'Place not known' }) as HTMLInputElement;
const toggle = () => fireEvent.click(control());

/** The fields of a Pin with no Place, as the edit route sends them. */
const UNPLACED = {
  ...FIELDS,
  latitude: undefined,
  longitude: undefined,
  precision: undefined,
};
const INFERRED = {
  date1: '1850',
  eventType: 'birth',
  placeName: 'Graaff-Reinet',
  qualifier: 'ABT',
};
const setupUnplaced = (over: Record<string, unknown> = {}) =>
  setupEdit({ data: { ...UNPLACED, ...over } as EditQuery['data'] });

it('shows the control off in the add form, under the Place name', async () => {
  setup();
  await ready();

  expect(control().checked).toBe(false);
  expect(
    placeField().compareDocumentPosition(control()) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

it('hides Place name, Coordinates, Look up and Precision with the control on, and shows the address', async () => {
  lookUpSetup();
  await ready();
  toggle();

  expect(screen.queryByLabelText('Place name')).toBeNull();
  expect(screen.queryByLabelText('Coordinates')).toBeNull();
  expect(screen.queryByLabelText('Precision')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Look up' })).toBeNull();
  expect(
    (screen.getByLabelText('Address as recorded') as HTMLInputElement).name
  ).toBe('address');
});

it('saves a Pin with no Place with the control on, and no coordinates', async () => {
  const { onSave, onSaved } = setup();

  await fillFixed();
  fireEvent.change(screen.getByLabelText('Address as recorded'), {
    target: { value: 'Farm Example' },
  });
  toggle();
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

  expect(
    (vi.mocked(onSave).mock.calls[0] as unknown as [Record<string, unknown>])[0]
  ).toMatchObject({ address: 'Farm Example', place: { kind: 'none' } });
});

// PIN-02, PIN-10 (GEO.11). "Give a place" starts the edit form with the control off.
it('starts the control on for the edit of a Pin with no Place, and off with `give`', async () => {
  setupUnplaced();
  await ready();
  expect(control().checked).toBe(true);
  cleanup();

  setup({
    edit: {
      id: PIN_ID,
      placeId: undefined,
      query: query({ data: UNPLACED as EditQuery['data'] }),
    },
    give: true,
  });
  await ready();
  expect(control().checked).toBe(false);
  expect(screen.getByLabelText('Coordinates')).toBeInstanceOf(HTMLElement);
});

const firstField = () =>
  document.querySelector('form input, form select, form textarea');

// PIN-02 (GEO.11). The focus.
it('focuses the first field when the fields load with `give`, and not otherwise', async () => {
  setup({
    edit: {
      id: PIN_ID,
      placeId: undefined,
      query: query({ data: UNPLACED as EditQuery['data'] }),
    },
    give: true,
  });
  await ready();
  await waitFor(() => expect(document.activeElement).toBe(firstField()));
  cleanup();

  setupUnplaced();
  await ready();
  expect(document.activeElement).toBe(document.body);
});

it('shows no control in a form with a fixed Place', async () => {
  setup({ place: FIXED });
  await ready();
  expect(
    screen.queryByRole('checkbox', { name: 'Place not known' })
  ).toBeNull();
});

it('asks for the coordinates with the control off and no point', async () => {
  const { onSave } = setup();

  await fillFixed();
  save();
  expect(await screen.findByText('Enter the coordinates.')).toBeInstanceOf(
    HTMLElement
  );
  expect(onSave).not.toHaveBeenCalled();
});

it('asks for a date with the control on and no date', async () => {
  const { onSave } = setup();

  await ready();
  toggle();
  save();
  expect(await screen.findByText('Enter a date.')).toBeInstanceOf(HTMLElement);
  expect(onSave).not.toHaveBeenCalled();
});

it('brings back the Place fields with their values when the control goes off', async () => {
  lookUpSetup({}, [RIETFONTEIN]);
  await typePlace('Riet');
  fireEvent.change(coordinatesField(), { target: { value: '-30, 20' } });
  fireEvent.change(precisionField(), { target: { value: 'farm' } });
  fireEvent.change(addressField(), { target: { value: 'Farm Example' } });
  toggle();
  toggle();

  expect(placeField().value).toBe('Riet');
  expect(coordinatesField().value).toBe('-30, 20');
  expect(precisionField().value).toBe('farm');
  expect((addressField() as HTMLInputElement).value).toBe('Farm Example');
});

it('keeps a map click made while the control is on, and shows it when the control goes off', async () => {
  const change = renderWithPoint();

  await ready();
  toggle();
  change(POINT);
  toggle();

  expect(coordinates()).toBe('-28.740000, 25.310000');
});

it('keeps the address in the plain field when it has no Look up', async () => {
  setup();
  await ready();
  fireEvent.change(screen.getByLabelText('Address as recorded'), {
    target: { value: 'Farm Example' },
  });
  toggle();
  expect(
    (screen.getByLabelText('Address as recorded') as HTMLInputElement).value
  ).toBe('Farm Example');
  fireEvent.change(screen.getByLabelText('Address as recorded'), {
    target: { value: 'Farm Other' },
  });
  toggle();
  expect(
    (screen.getByLabelText('Address as recorded') as HTMLInputElement).value
  ).toBe('Farm Other');
});

it('opens the edit form of a Pin with no Place with the control on', async () => {
  setupUnplaced();
  await ready();

  expect(control().checked).toBe(true);
  expect(screen.queryByLabelText('Coordinates')).toBeNull();
  expect(
    (screen.getByLabelText('Address as recorded') as HTMLInputElement).value
  ).toBe('1 Church Street');
});

it('opens the edit form of a Pin with a Place with the control off', async () => {
  setupEdit();
  await ready();
  expect(control().checked).toBe(false);
});

it('gives a Pin its own Place when the control goes off, a point is typed and the form saves', async () => {
  const { onSave, onSaved } = setupUnplaced();

  await ready();
  toggle();
  fireEvent.change(coordinatesField(), { target: { value: '-33.93, 18.42' } });
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

  expect(placeSaved(onSave)).toMatchObject({
    kind: 'new',
    latitude: -33.93,
    longitude: 18.42,
  });
});

it('takes the Place from a Pin when the control goes on, and saves "none"', async () => {
  const { onSave, onSaved } = setupEdit();

  await ready();
  toggle();
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

  expect(placeSaved(onSave)).toEqual({ kind: 'none' });
});

it('keeps the Place of a Pin whose control goes on and then off', async () => {
  const { onSave, onSaved } = setupEdit();

  await ready();
  toggle();
  toggle();
  save();
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

  expect(placeSaved(onSave)).toEqual({ kind: 'stays' });
});

it('shows the hint of an inferred Place under the control, on and off', async () => {
  setupUnplaced({ inferred: INFERRED });
  await ready();

  const hint = 'Shown at Graaff-Reinet from your Birth of about 1850';

  expect(control().getAttribute('aria-describedby')).toBeTruthy();
  expect(screen.getByText(hint)).toBeInstanceOf(HTMLElement);
  toggle();
  expect(screen.getByText(hint)).toBeInstanceOf(HTMLElement);
});

it('reads "the place of" in the hint when the Place has no name on the day', async () => {
  setupUnplaced({ inferred: { ...INFERRED, placeName: undefined } });
  await ready();
  expect(
    screen.getByText('Shown at the place of your Birth of about 1850')
  ).toBeInstanceOf(HTMLElement);
});

it('shows no hint for an Unmapped pin or a Pin with its own Place', async () => {
  setupUnplaced();
  await ready();
  expect(control().getAttribute('aria-describedby')).toBeNull();
});

it('turns the control on when the fields of a Pin with no Place load late', async () => {
  answer([PERSON]);

  const form = (data?: EditQuery['data']) => (
    <QueryProvider>
      <PinForm
        edit={{
          id: PIN_ID,
          placeId: PLACE_ID,
          query: query({ data, isPending: data === undefined }),
        }}
        map={MAP}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryProvider>
  );
  const { rerender } = render(form());

  rerender(form(UNPLACED as EditQuery['data']));
  await ready();
  expect(control().checked).toBe(true);
});
