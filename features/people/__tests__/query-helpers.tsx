import type { ReactNode } from 'react';

import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, vi } from 'vitest';

import { QueryProvider } from '@ks/app/QueryProvider';

export const fetchStub = vi.fn();

/** Puts `fetchStub` in place of `fetch` and clears the storage around each test. */
export const stubFetch = () => {
  beforeEach(() => {
    fetchStub.mockReset();
    vi.stubGlobal('fetch', fetchStub);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
};

export const inProvider = (children: ReactNode) => (
  <QueryProvider>{children}</QueryProvider>
);

export const renderInProvider = (children: ReactNode) =>
  render(inProvider(children));

/** A component that shows its name with the row count, or the error, of one query. */
type Reader = (props: { name: string }) => ReactNode;

/** Mounts two readers of one query side by side. */
export const renderTwoReaders = (Reader: Reader) =>
  renderInProvider(
    <>
      <Reader name='one' />
      <Reader name='two' />
    </>
  );

export const expectOneRequestTo = (path: string) => {
  expect(fetchStub).toHaveBeenCalledTimes(1);
  expect(fetchStub.mock.calls[0][0]).toBe(path);
};

export const waitForText = (
  text: string,
  options?: Parameters<typeof waitFor>[1]
) =>
  waitFor(() => {
    expect(document.body.textContent).toContain(text);
  }, options);

/** Mounts one reader and waits until it holds its one row. */
export const mountOneReader = async (Reader: Reader) => {
  const view = renderInProvider(<Reader name='one' />);

  await waitForText('one: 1');

  return view;
};

/** Mounts one reader, then a late one beside it. */
export const mountLateReader = async (Reader: Reader) => {
  const { rerender } = await mountOneReader(Reader);

  rerender(
    inProvider(
      <>
        <Reader name='one' />
        <Reader name='late' />
      </>
    )
  );
};

/** Refuses each request with `status`, mounts one reader and waits for its error state. */
export const mountRefusedReader = async (Reader: Reader, status: number) => {
  fetchStub.mockResolvedValue(new Response(null, { status }));

  renderInProvider(<Reader name='one' />);

  await waitForText('one: error');
};
