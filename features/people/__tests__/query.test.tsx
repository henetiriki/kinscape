import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';

import {
  expectOneRequestTo,
  fetchStub,
  inProvider,
  mountLateReader,
  mountOneReader,
  mountRefusedReader,
  renderInProvider,
  renderTwoReaders,
  stubFetch,
  waitForText,
} from '@ks/features/people/__tests__/query-helpers';
import {
  LinksReader,
  PeopleReader,
  PlacesReader,
  ReloadButton,
  ReloadLinksButton,
  ReloadPlacesButton,
} from '@ks/features/people/__tests__/readers';
import {
  fetchParentLinks,
  fetchPeople,
  fetchPlaces,
} from '@ks/features/people/query';

// PIN-01, NFR-03. Data is synthetic.
const PERSON = {
  givenNames: 'Ana',
  id: '01900000-0000-7000-8000-0000000000a1',
  surname: 'Smit',
};

const LINK = {
  childId: '01900000-0000-7000-8000-0000000000a2',
  parentId: '01900000-0000-7000-8000-0000000000a1',
};

const PLACE = {
  id: '01900000-0000-7000-a000-0000000000c1',
  latitude: -33,
  longitude: 18,
  names: [{ name: 'Rietfontein' }],
  precision: 'farm',
  version: 1,
};

/** Answers each request with these rows. */
const answerWith = (...rows: unknown[]) =>
  fetchStub.mockImplementation(async () => Response.json(rows));

stubFetch();

it.each([
  { path: '/data/people', Reader: PeopleReader, row: PERSON },
  // EXP-03
  { path: '/data/parent-links', Reader: LinksReader, row: LINK },
  // EXP-04
  { path: '/data/places', Reader: PlacesReader, row: PLACE },
])(
  'asks $path once when two readers mount together',
  async ({ path, Reader, row }) => {
    answerWith(row);

    renderTwoReaders(Reader);

    await waitForText('one: 1');
    expect(document.body.textContent).toContain('two: 1');
    expectOneRequestTo(path);
  }
);

it('sends no request for a late reader while a reader stays mounted', async () => {
  answerWith(PERSON);

  await mountLateReader(PeopleReader);

  expect(document.body.textContent).toContain('late: 1');
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('asks again when a new reader mounts after the last one unmounted', async () => {
  answerWith(PERSON);

  const { rerender } = await mountOneReader(PeopleReader);

  rerender(inProvider(null));
  // `gcTime: 0` removes the query on the next timer tick.
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 10));
  });
  rerender(inProvider(<PeopleReader name='again' />));

  await waitFor(() => {
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
  expect(fetchStub.mock.calls[1][0]).toBe('/data/people');
});

it.each([
  // PIN-01, EXP-03
  {
    button: 'Reload',
    Reader: PeopleReader,
    Reload: ReloadButton,
    row: PERSON,
    rows: 'Persons',
  },
  // EXP-03
  {
    button: 'Reload links',
    Reader: LinksReader,
    Reload: ReloadLinksButton,
    row: LINK,
    rows: 'links',
  },
  // EXP-04: M3.3.13
  {
    button: 'Reload places',
    Reader: PlacesReader,
    Reload: ReloadPlacesButton,
    row: PLACE,
    rows: 'Places',
  },
])(
  'asks again for the $rows that a mounted reader holds after a reload',
  async ({ button, Reader, Reload, row }) => {
    answerWith(row);

    renderInProvider(
      <>
        <Reader name='one' />
        <Reload />
      </>
    );

    await waitForText('one: 1');
    answerWith(row, row);
    fireEvent.click(screen.getByText(button));

    await waitForText('one: 2');
    expect(fetchStub).toHaveBeenCalledTimes(2);
  }
);

it.each([
  [
    'shows the error state after one request when the response is 401',
    PeopleReader,
  ],
  // EXP-03
  [
    'shows the error state of the links after one request when the response is 401',
    LinksReader,
  ],
  // EXP-04
  [
    'shows the error state of the Places when the response is 401',
    PlacesReader,
  ],
] as const)('%s', async (_name, Reader) => {
  await mountRefusedReader(Reader, 401);

  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it.each([
  // EXP-03
  { fetcher: fetchParentLinks, row: LINK, rows: 'links' },
  // EXP-04
  { fetcher: fetchPlaces, row: PLACE, rows: 'Places' },
])(
  'rejects $fetcher.name with the status, and gives the $rows of a good response',
  async ({ fetcher, row }) => {
    fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));

    await expect(fetcher()).rejects.toMatchObject({ status: 401 });

    fetchStub.mockResolvedValueOnce(Response.json([row]));

    await expect(fetcher()).resolves.toEqual([row]);
  }
);

it('leaves no Person in local storage or session storage', async () => {
  answerWith(PERSON);

  await mountOneReader(PeopleReader);

  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
});

it('rejects fetchPeople with the status of a response that is not OK', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  await expect(fetchPeople()).rejects.toMatchObject({ status: 401 });
});

// EXP-03, EXP-04
it.each([
  ['People', fetchPeople],
  ['Parent links', fetchParentLinks],
  ['Places', fetchPlaces],
] as const)('names the %s request in its error', async (label, fetcher) => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  await expect(fetcher()).rejects.toThrow(`${label} request failed: 401`);
});

it('gives the Persons that fetchPeople reads', async () => {
  fetchStub.mockResolvedValue(Response.json([PERSON]));

  await expect(fetchPeople()).resolves.toEqual([PERSON]);
});
