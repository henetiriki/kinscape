import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { QueryProvider } from '@ks/app/QueryProvider';
import {
  LinksReader,
  PeopleReader,
  ReloadButton,
  ReloadLinksButton,
} from '@ks/features/people/__tests__/readers';
import { fetchParentLinks, fetchPeople } from '@ks/features/people/query';

// PIN-01, NFR-03. Data is synthetic.
const PERSON = {
  givenNames: 'Ana',
  id: '01900000-0000-7000-8000-0000000000a1',
  surname: 'Smit',
};

const fetchStub = vi.fn();

beforeEach(() => {
  fetchStub.mockReset();
  vi.stubGlobal('fetch', fetchStub);
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('asks /data/people once when two readers mount together', async () => {
  fetchStub.mockImplementation(async () => Response.json([PERSON]));

  render(
    <QueryProvider>
      <PeopleReader name='one' />
      <PeopleReader name='two' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });
  expect(document.body.textContent).toContain('two: 1');
  expect(fetchStub).toHaveBeenCalledTimes(1);
  expect(fetchStub.mock.calls[0][0]).toBe('/data/people');
});

it('sends no request for a late reader while a reader stays mounted', async () => {
  fetchStub.mockImplementation(async () => Response.json([PERSON]));

  const { rerender } = render(
    <QueryProvider>
      <PeopleReader name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });

  rerender(
    <QueryProvider>
      <PeopleReader name='one' />
      <PeopleReader name='late' />
    </QueryProvider>
  );

  expect(document.body.textContent).toContain('late: 1');
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('asks again when a new reader mounts after the last one unmounted', async () => {
  fetchStub.mockImplementation(async () => Response.json([PERSON]));

  const { rerender } = render(
    <QueryProvider>
      <PeopleReader name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });

  rerender(<QueryProvider>{null}</QueryProvider>);
  // `gcTime: 0` removes the query on the next timer tick.
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 10));
  });
  rerender(
    <QueryProvider>
      <PeopleReader name='again' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
  expect(fetchStub.mock.calls[1][0]).toBe('/data/people');
});

// PIN-01, EXP-03
it('asks again for the Persons that a mounted reader holds after a reload', async () => {
  fetchStub.mockImplementation(async () => Response.json([PERSON]));

  render(
    <QueryProvider>
      <PeopleReader name='one' />
      <ReloadButton />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });
  fetchStub.mockImplementation(async () => Response.json([PERSON, PERSON]));
  fireEvent.click(screen.getByText('Reload'));

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 2');
  });
  expect(fetchStub).toHaveBeenCalledTimes(2);
});

const LINK = {
  childId: '01900000-0000-7000-8000-0000000000a2',
  parentId: '01900000-0000-7000-8000-0000000000a1',
};

// EXP-03
it('asks /data/parent-links once when two readers mount together', async () => {
  fetchStub.mockImplementation(async () => Response.json([LINK]));

  render(
    <QueryProvider>
      <LinksReader name='one' />
      <LinksReader name='two' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('two: 1');
  });
  expect(fetchStub).toHaveBeenCalledTimes(1);
  expect(fetchStub.mock.calls[0][0]).toBe('/data/parent-links');
});

// EXP-03
it('asks again for the links that a mounted reader holds after a reload', async () => {
  fetchStub.mockImplementation(async () => Response.json([LINK]));

  render(
    <QueryProvider>
      <LinksReader name='one' />
      <ReloadLinksButton />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });
  fetchStub.mockImplementation(async () => Response.json([LINK, LINK]));
  fireEvent.click(screen.getByText('Reload links'));

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 2');
  });
  expect(fetchStub).toHaveBeenCalledTimes(2);
});

// EXP-03
it('shows the error state of the links after one request when the response is 401', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  render(
    <QueryProvider>
      <LinksReader name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: error');
  });
});

// EXP-03
it('rejects fetchParentLinks with the status, and gives the links of a good response', async () => {
  fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));

  await expect(fetchParentLinks()).rejects.toMatchObject({ status: 401 });

  fetchStub.mockResolvedValueOnce(Response.json([LINK]));

  await expect(fetchParentLinks()).resolves.toEqual([LINK]);
});

it('leaves no Person in local storage or session storage', async () => {
  fetchStub.mockImplementation(async () => Response.json([PERSON]));

  render(
    <QueryProvider>
      <PeopleReader name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
});

it('shows the error state after one request when the response is 401', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  render(
    <QueryProvider>
      <PeopleReader name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: error');
  });
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('rejects fetchPeople with the status of a response that is not OK', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  await expect(fetchPeople()).rejects.toMatchObject({ status: 401 });
});

it('gives the Persons that fetchPeople reads', async () => {
  fetchStub.mockResolvedValue(Response.json([PERSON]));

  await expect(fetchPeople()).resolves.toEqual([PERSON]);
});
