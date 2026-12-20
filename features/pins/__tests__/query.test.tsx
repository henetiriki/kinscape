import { useQueryClient } from '@tanstack/react-query';
import * as ReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest';

import type { PersonId } from '@ks/lib/domain/ids/types.ts';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { QueryProvider } from '@ks/app/QueryProvider';
import {
  usePersonPins,
  usePinDetails,
  usePinEdit,
  usePins,
  usePinsFetching,
  useReloadPinDetails,
  useUnmappedPins,
  useWritePin,
} from '@ks/features/pins';
import {
  fetchPinDetails,
  fetchPinEdit,
  fetchPins,
} from '@ks/features/pins/query';

// PIN-02, NFR-01, NFR-03. Data is synthetic.
const PIN = {
  date1: '1850-03-04',
  eventType: 'baptism',
  id: '01900000-0000-7000-b000-0000000000d1' as MapPin['id'],
  latitude: -33.9,
  longitude: 18.4,
  qualifier: 'EXACT',
  span: { validFrom: 1, validTo: 2 },
};

/** The answer of `/data/pins` for these Pins, with no Unmapped pin. */
const treeOf = (...pins: unknown[]) => Response.json({ pins, unmapped: [] });

const DETAILS = {
  address: '1 Church Street',
  chain: [],
  eventType: 'baptism',
  givenNames: 'Ana',
  surname: 'Smit',
};

const DetailsProbe = ({ name }: { name: string }) => {
  const { data, isError } = usePinDetails(PIN.id);

  return (
    <p>{`${name}: ${isError ? 'error' : (data?.surname ?? 'loading')}`}</p>
  );
};

const Reloader = () => {
  const reload = useReloadPinDetails();

  return (
    <button onClick={() => reload()} type='button'>
      reload
    </button>
  );
};

const fetchStub = vi.fn();

const Probe = ({ name }: { name: string }) => {
  const { data, isError } = usePins();

  return <p>{`${name}: ${isError ? 'error' : (data?.length ?? 'loading')}`}</p>;
};

beforeEach(() => {
  fetchStub.mockReset();
  vi.stubGlobal('fetch', fetchStub);
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('sends one request when two parts of the page ask for the Pins', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  render(
    <QueryProvider>
      <Probe name='one' />
      <Probe name='two' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });
  expect(document.body.textContent).toContain('two: 1');
  expect(fetchStub).toHaveBeenCalledTimes(1);
  expect(fetchStub.mock.calls[0][0]).toBe('/data/pins');
});

const UnmappedProbe = () => {
  const { data } = useUnmappedPins();

  return <p>{`unmapped: ${data?.length ?? 'loading'}`}</p>;
};

// PIN-10
it('gives the Unmapped pins from the cache of the Pins, with no second request', async () => {
  fetchStub.mockResolvedValue(
    Response.json({
      pins: [PIN],
      unmapped: [
        { ...PIN, id: 'a' },
        { ...PIN, id: 'b' },
      ],
    })
  );

  render(
    <QueryProvider>
      <Probe name='one' />
      <UnmappedProbe />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('unmapped: 2');
  });
  expect(document.body.textContent).toContain('one: 1');
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('loads the Pins once for the life of the page', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  const { rerender } = render(
    <QueryProvider>
      <Probe name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });

  rerender(
    <QueryProvider>
      <Probe name='one' />
      <Probe name='late' />
    </QueryProvider>
  );

  expect(document.body.textContent).toContain('late: 1');
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('leaves no Pin in local storage or session storage', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  render(
    <QueryProvider>
      <Probe name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: 1');
  });
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
});

it('retries a 503 and shows the Pins when the next response is OK', async () => {
  fetchStub
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(treeOf(PIN));

  render(
    <QueryProvider>
      <Probe name='one' />
    </QueryProvider>
  );

  await waitFor(
    () => {
      expect(document.body.textContent).toContain('one: 1');
    },
    { timeout: 5000 }
  );
  expect(fetchStub).toHaveBeenCalledTimes(2);
});

it('shows the error state after one request when the response is 401', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  render(
    <QueryProvider>
      <Probe name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: error');
  });
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('rejects fetchPins on a response that is not OK', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  await expect(fetchPins()).rejects.toThrow('401');
});

it('names the Pins request in the error of fetchPins', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));

  await expect(fetchPins()).rejects.toThrow('Pins request failed: 401');
});

it('gives the Pins that fetchPins reads', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  await expect(fetchPins()).resolves.toEqual({ pins: [PIN], unmapped: [] });
});

it('sends one request for the details when two parts ask, and none for a late third', async () => {
  fetchStub.mockResolvedValue(Response.json(DETAILS));

  const { rerender } = render(
    <QueryProvider>
      <DetailsProbe name='one' />
      <DetailsProbe name='two' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: Smit');
  });
  expect(document.body.textContent).toContain('two: Smit');

  rerender(
    <QueryProvider>
      <DetailsProbe name='one' />
      <DetailsProbe name='two' />
      <DetailsProbe name='late' />
    </QueryProvider>
  );

  expect(document.body.textContent).toContain('late: Smit');
  expect(fetchStub).toHaveBeenCalledTimes(1);
  expect(fetchStub.mock.calls[0][0]).toBe(`/data/pins/${PIN.id}`);
});

it('shows the error state of the details after one request when the response is 404', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 404 }));

  render(
    <QueryProvider>
      <DetailsProbe name='one' />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('one: error');
  });
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

it('rejects fetchPinDetails on a response that is not OK', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 404 }));

  await expect(fetchPinDetails(PIN.id)).rejects.toThrow('404');
});

const EDIT = { address: '1 Church Street', version: 2 };

const EditProbe = () => {
  const { data, isError } = usePinEdit(PIN.id);

  return <p>{`edit: ${isError ? 'error' : (data?.version ?? 'loading')}`}</p>;
};

it('asks for the edit fields by the key of the Pin and shows the version', async () => {
  fetchStub.mockResolvedValue(Response.json(EDIT));

  render(
    <QueryProvider>
      <EditProbe />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('edit: 2');
  });
  expect(fetchStub).toHaveBeenCalledTimes(1);
  expect(fetchStub.mock.calls[0][0]).toBe(`/data/pins/${PIN.id}/edit`);
});

it('asks again for the edit fields when the form mounts again', async () => {
  fetchStub.mockImplementation(async () => Response.json(EDIT));

  const { rerender } = render(
    <QueryProvider>
      <EditProbe />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('edit: 2');
  });
  rerender(<QueryProvider>{null}</QueryProvider>);
  // `gcTime: 0` drops the query on the next timer tick.
  await new Promise(resolve => setTimeout(resolve, 10));
  rerender(
    <QueryProvider>
      <EditProbe />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('edit: 2');
  });
  expect(fetchStub).toHaveBeenCalledTimes(2);
});

it('rejects fetchPinEdit on a response that is not OK', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 404 }));

  await expect(fetchPinEdit(PIN.id)).rejects.toThrow('404');
});

it('gives the fields that fetchPinEdit reads', async () => {
  fetchStub.mockResolvedValue(Response.json(EDIT));

  await expect(fetchPinEdit(PIN.id)).resolves.toEqual(EDIT);
});

it('gives the details that fetchPinDetails reads', async () => {
  fetchStub.mockResolvedValue(Response.json(DETAILS));

  await expect(fetchPinDetails(PIN.id)).resolves.toEqual(DETAILS);
});

// PIN-01, PIN-02, NFR-03
const SECOND = {
  ...PIN,
  id: '01900000-0000-7000-b000-0000000000d2' as MapPin['id'],
};
const EDITED = { ...PIN, eventType: 'burial' as const, latitude: -26.2 };

const urlOf = (call: unknown[]) => String(call[0]);
const callsTo = (path: string) =>
  fetchStub.mock.calls.filter(call => urlOf(call) === path).length;

const Writer = ({ pin }: { pin: object }) => {
  const write = useWritePin();
  const client = useQueryClient();

  return (
    <>
      <button onClick={() => write(pin as MapPin)} type='button'>
        write
      </button>
      <button
        onClick={() => {
          clientSpy.cancelQueries = vi.spyOn(client, 'cancelQueries');
          clientSpy.setQueryData = vi.spyOn(client, 'setQueryData');
          clientSpy.invalidateQueries = vi.spyOn(client, 'invalidateQueries');
        }}
        type='button'>
        spy
      </button>
    </>
  );
};

const clientSpy = {} as {
  cancelQueries: ReturnType<typeof vi.spyOn>;
  invalidateQueries: ReturnType<typeof vi.spyOn>;
  setQueryData: ReturnType<typeof vi.spyOn>;
};

const Listed = () => {
  const { data, isError } = usePins();
  const pins = data
    ?.map(({ eventType, id }) => `${eventType}@${id.slice(-2)}`)
    .join(',');

  return <p>{`listed: ${pins ?? 'none'}${isError ? ' error' : ''}`}</p>;
};

const write = () => fireEvent.click(screen.getByText('write'));

it('puts a new Pin at the end of the cached Pins and loads the Pins again', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  fetchStub.mockImplementation(() => new Promise(() => {}));
  write();

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      'listed: baptism@d1,baptism@d2'
    );
  });
  expect(callsTo('/data/pins')).toBe(2);
});

const UNMAPPED = {
  date1: '1851',
  eventType: 'residence',
  id: '01900000-0000-7000-b000-0000000000d3' as MapPin['id'],
  qualifier: 'EXACT',
  span: { validFrom: 1, validTo: 2 },
};

/** The whole cached answer of `/data/pins`, with no `select`. */
const Whole = () => {
  const { data } = ReactQuery.useQuery({
    queryFn: fetchPins,
    queryKey: ['pins'],
    staleTime: Infinity,
  });
  const ids = data?.unmapped.map(({ id }) => id.slice(-2)).join(',');

  return <p>{`unmapped: ${ids || 'none'}`}</p>;
};

// PIN-10, #1548 plan D10
it('keeps the Unmapped pins in the cache, and gives usePins the Pins only', async () => {
  fetchStub.mockResolvedValue(
    Response.json({ pins: [PIN], unmapped: [UNMAPPED] })
  );

  render(
    <QueryProvider>
      <Listed />
      <Whole />
    </QueryProvider>
  );

  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  expect(document.body.textContent).toContain('unmapped: d3');
  expect(document.body.textContent).not.toContain('residence');
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

// PIN-10
it('takes a saved Pin out of the Unmapped pins at once', async () => {
  fetchStub.mockResolvedValue(
    Response.json({ pins: [PIN], unmapped: [UNMAPPED] })
  );

  render(
    <QueryProvider>
      <Listed />
      <Whole />
      <Writer pin={{ ...PIN, id: UNMAPPED.id }} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('unmapped: d3');
  });
  fetchStub.mockImplementation(() => new Promise(() => {}));
  write();

  await waitFor(() => {
    expect(document.body.textContent).toContain('unmapped: none');
  });
  expect(document.body.textContent).toContain('listed: baptism@d1,baptism@d3');
});

// PIN-10 (GEO.6 D7)
it('writes nothing for no Pin, and loads the Pins again so a removed Place leaves the map', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN, SECOND));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={undefined as never} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('baptism@d1,baptism@d2');
  });
  fetchStub.mockResolvedValue(treeOf(PIN));
  fireEvent.click(screen.getByText('spy'));
  write();

  await waitFor(() => {
    expect(callsTo('/data/pins')).toBe(2);
    expect(document.body.textContent).not.toContain('d2');
  });
  expect(document.body.textContent).toContain('listed: baptism@d1');
  expect(clientSpy.setQueryData).not.toHaveBeenCalled();
});

it('replaces the Pin with the same id and keeps one', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN, SECOND));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={EDITED} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  fetchStub.mockImplementation(() => new Promise(() => {}));
  write();

  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: burial@d1,baptism@d2');
  });
});

it('writes no partial list when the Pins have not loaded, and loads them once', async () => {
  fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: none error');
  });
  fetchStub.mockResolvedValue(treeOf(PIN));
  write();

  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  expect(document.body.textContent).not.toContain('d2');
  expect(callsTo('/data/pins')).toBe(2);
});

it('shows a Pin that is saved while the first load is in flight, after the load ends', async () => {
  let release: (response: Response) => void = () => {};

  fetchStub.mockImplementationOnce(
    () =>
      new Promise<Response>(resolve => {
        release = resolve;
      })
  );

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  write();
  // The second load starts after the save, so the server answer holds the new Pin.
  fetchStub.mockResolvedValue(treeOf(PIN, SECOND));
  release(treeOf(PIN));

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      'listed: baptism@d1,baptism@d2'
    );
  });
  expect(callsTo('/data/pins')).toBe(2);
});

it('sets the data, then invalidates once with the key of the Pins', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  fireEvent.click(screen.getByText('spy'));
  write();

  expect(clientSpy.invalidateQueries).toHaveBeenCalledTimes(1);
  expect(clientSpy.invalidateQueries).toHaveBeenCalledWith(
    expect.objectContaining({ queryKey: ['pins'] })
  );
  expect(clientSpy.setQueryData.mock.invocationCallOrder[0]).toBeLessThan(
    clientSpy.invalidateQueries.mock.invocationCallOrder[0]!
  );
});

// EXP-04: another Pin at the same Place holds the old names and `version` too.
it('loads the details of each Pin again on request, and not the edit fields or the Pins', async () => {
  const OTHER = '01900000-0000-7000-b000-0000000000d2' as MapPin['id'];

  fetchStub.mockImplementation(async (path: string) => {
    if (path === '/data/pins') return treeOf(PIN);

    return Response.json(path.endsWith('/edit') ? EDIT : DETAILS);
  });

  const OtherProbe = () => {
    const { data } = usePinDetails(OTHER);

    return <p>{`other: ${data?.surname ?? 'loading'}`}</p>;
  };

  render(
    <QueryProvider>
      <Listed />
      <DetailsProbe name='details' />
      <OtherProbe />
      <EditProbe />
      <Reloader />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('details: Smit');
  });
  expect(document.body.textContent).toContain('other: Smit');
  fireEvent.click(screen.getByText('reload'));

  await waitFor(() => {
    expect(callsTo(`/data/pins/${PIN.id}`)).toBe(2);
    expect(callsTo(`/data/pins/${OTHER}`)).toBe(2);
  });
  expect(callsTo(`/data/pins/${PIN.id}/edit`)).toBe(1);
  expect(callsTo('/data/pins')).toBe(1);
});

it('loads the details again, and does not ask again for the fields of the open edit panel', async () => {
  fetchStub.mockImplementation(async (path: string) => {
    if (path === '/data/pins') return treeOf(PIN);

    return Response.json(path.endsWith('/edit') ? EDIT : DETAILS);
  });

  render(
    <QueryProvider>
      <Listed />
      <DetailsProbe name='details' />
      <EditProbe />
      <Writer pin={EDITED} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('details: Smit');
  });
  expect(document.body.textContent).toContain('edit: 2');
  write();

  await waitFor(() => {
    expect(callsTo(`/data/pins/${PIN.id}`)).toBe(2);
  });
  expect(callsTo(`/data/pins/${PIN.id}/edit`)).toBe(1);
});

it('keeps the written Pin when the reload fails', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  fetchStub.mockResolvedValue(new Response(null, { status: 401 }));
  write();

  await waitFor(() => {
    expect(document.body.textContent).toContain(
      'listed: baptism@d1,baptism@d2 error'
    );
  });
});

// PIN-02: when a save cancels a load, and which queries a reload marks as stale.
it('cancels only the query of the Pins when a save comes during the first load', () => {
  fetchStub.mockImplementation(() => new Promise(() => {}));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  fireEvent.click(screen.getByText('spy'));
  write();

  expect(clientSpy.cancelQueries).toHaveBeenCalledTimes(1);
  expect(clientSpy.cancelQueries).toHaveBeenCalledWith({
    exact: true,
    queryKey: ['pins'],
  });
});

it('cancels no load when the first load failed and a save comes', async () => {
  fetchStub.mockResolvedValueOnce(new Response(null, { status: 401 }));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: none error');
  });
  fetchStub.mockResolvedValue(treeOf(PIN));
  fireEvent.click(screen.getByText('spy'));
  write();

  expect(clientSpy.cancelQueries).not.toHaveBeenCalled();
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
});

it('cancels no load when the Pins are there and a reload is in flight', async () => {
  fetchStub.mockResolvedValue(treeOf(PIN));

  render(
    <QueryProvider>
      <Listed />
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('listed: baptism@d1');
  });
  fetchStub.mockImplementation(() => new Promise(() => {}));
  write();
  await waitFor(() => {
    expect(callsTo('/data/pins')).toBe(2);
  });
  fireEvent.click(screen.getByText('spy'));
  write();

  expect(clientSpy.cancelQueries).not.toHaveBeenCalled();
});

it('writes and asks for nothing when no part of the page reads the Pins', () => {
  const errors: unknown[] = [];
  const onError = (event: ErrorEvent) => {
    event.preventDefault();
    errors.push(event.error);
  };

  window.addEventListener('error', onError);
  onTestFinished(() => window.removeEventListener('error', onError));
  render(
    <QueryProvider>
      <Writer pin={SECOND} />
    </QueryProvider>
  );
  write();

  expect(errors).toEqual([]);
  expect(fetchStub).not.toHaveBeenCalled();
});

it('marks no query outside the Pins as stale when the details load again', async () => {
  fetchStub.mockImplementation(async (path: string) =>
    Response.json(path === '/other' ? { other: true } : DETAILS)
  );

  const OtherProbe = () => {
    const { data } = ReactQuery.useQuery({
      queryFn: async () => (await fetch('/other')).json(),
      queryKey: ['places', 'one'],
      staleTime: Infinity,
    });

    return <p>{`other: ${data ? 'loaded' : 'loading'}`}</p>;
  };
  const ReloadDetails = () => (
    <button onClick={useReloadPinDetails()} type='button'>
      reload
    </button>
  );

  render(
    <QueryProvider>
      <DetailsProbe name='details' />
      <OtherProbe />
      <ReloadDetails />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('details: Smit');
  });
  expect(document.body.textContent).toContain('other: loaded');
  fireEvent.click(screen.getByText('reload'));

  await waitFor(() => {
    expect(callsTo(`/data/pins/${PIN.id}`)).toBe(2);
  });
  expect(callsTo('/other')).toBe(1);
});

it('keys the edit fields by the Pin id and "edit"', async () => {
  fetchStub.mockResolvedValue(Response.json(EDIT));

  const Keys = () => {
    const client = useQueryClient();
    const keys = client
      .getQueryCache()
      .getAll()
      .map(({ queryKey }) => queryKey);

    return <p>{`keys: ${JSON.stringify(keys)}`}</p>;
  };

  render(
    <QueryProvider>
      <EditProbe />
      <Keys />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('edit: 2');
  });

  expect(document.body.textContent).toContain(
    `keys: [["pins","${PIN.id}","edit"]]`
  );
});

// EXP-05
const PERSON = '01900000-0000-7000-a000-0000000000a1' as PersonId;
const PERSON_PINS = {
  person: { givenNames: 'Ana', surname: 'Smit' },
  pins: [],
};

const PersonProbe = ({ id = PERSON }: { id?: PersonId }) => {
  const { data, error, isError } = usePersonPins(id);

  const status = (error as { status?: number } | null)?.status;
  const text = isError
    ? `error ${status}`
    : (data?.person.surname ?? 'loading');

  return <p>{`person: ${text}`}</p>;
};

it('asks the route of the Person for the Pins', async () => {
  fetchStub.mockResolvedValue(Response.json(PERSON_PINS));
  render(
    <QueryProvider>
      <PersonProbe />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('person: Smit');
  });
  expect(callsTo(`/data/people/${PERSON}/pins`)).toBe(1);
});

it('gives the error with status 404 for an unknown Person, after one request', async () => {
  fetchStub.mockResolvedValue(new Response(null, { status: 404 }));
  render(
    <QueryProvider>
      <PersonProbe />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('person: error 404');
  });
  expect(callsTo(`/data/people/${PERSON}/pins`)).toBe(1);
});

it('loads the list of a Person again after a Pin save and after a reload of the details', async () => {
  fetchStub.mockImplementation(async (path: string) => {
    if (path === '/data/pins') return treeOf(PIN);

    return Response.json(path.includes('/people/') ? PERSON_PINS : DETAILS);
  });

  render(
    <QueryProvider>
      <Listed />
      <PersonProbe />
      <Writer pin={EDITED} />
      <Reloader />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('person: Smit');
  });
  write();
  await waitFor(() => {
    expect(callsTo(`/data/people/${PERSON}/pins`)).toBe(2);
  });
  fireEvent.click(screen.getByText('reload'));
  await waitFor(() => {
    expect(callsTo(`/data/people/${PERSON}/pins`)).toBe(3);
  });
});

// EXP-05: the focus of the Person panel waits for the end of each Pins load.
const FetchingProbe = () => (
  <p>{`fetching: ${usePinsFetching() ? 'yes' : 'no'}`}</p>
);

it('says that a query of the Pins loads, from the first load of the Pins to its end', async () => {
  let release = () => {};

  fetchStub.mockImplementation(
    () =>
      new Promise(resolve => {
        release = () => resolve(treeOf(PIN));
      })
  );
  render(
    <QueryProvider>
      <Probe name='pins' />
      <FetchingProbe />
    </QueryProvider>
  );
  await waitFor(() => {
    expect(document.body.textContent).toContain('fetching: yes');
  });
  release();
  await waitFor(() => {
    expect(document.body.textContent).toContain('fetching: no');
  });
});
