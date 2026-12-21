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

/** Mounts two readers of one query side by side. */
export const renderTwoReaders = (
  Reader: (props: { name: string }) => ReactNode
) =>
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

export const expectNoStoredData = () => {
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
};
