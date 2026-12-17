import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { usePersonParam } from '@ks/app/@map/usePersonParam';

// The URL of the page is the source of `useSearchParams`, as in the app (MAP-10, EXP-05).
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const ID = '01900000-0000-7000-9000-000000000001';
const OTHER = '01900000-0000-7000-9000-000000000002';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

it('opens no panel when the URL has no param', () => {
  const { result } = renderHook(() => usePersonParam());

  expect(result.current.id).toBeUndefined();
});

it('reads the id of the URL, with no name', () => {
  window.history.replaceState(null, '', `/?person=${ID}`);

  const { result } = renderHook(() => usePersonParam());

  expect(result.current).toMatchObject({ id: ID, name: undefined });
});

it('keeps the raw text of an id that fails validation', () => {
  window.history.replaceState(null, '', '/?person=nope');

  const { result } = renderHook(() => usePersonParam());

  expect(result.current.id).toBe('nope');
});

it('writes the id and keeps the name of a press, and keeps the other params', () => {
  window.history.replaceState(null, '', '/?layers=1');

  const { result } = renderHook(() => usePersonParam());

  act(() => result.current.show(ID, 'Jan Botha'));
  expect(result.current).toMatchObject({ id: ID, name: 'Jan Botha' });
  expect(window.location.search).toBe(`?layers=1&person=${ID}`);
});

// Next.js skips its URL sync for a state that holds `__NA`, which is the state of a page that the router wrote.
it('writes with a null state, so Next.js syncs the URL', () => {
  window.history.replaceState({ __NA: true }, '', '/');

  const replace = vi.spyOn(window.history, 'replaceState');
  const { result } = renderHook(() => usePersonParam());

  act(() => result.current.show(ID));
  act(() => result.current.close());
  expect(replace.mock.calls.map(([state]) => state)).toEqual([null, null]);
  replace.mockRestore();
});

it('removes the param on close, and keeps the other params', () => {
  window.history.replaceState(null, '', `/?layers=1&person=${ID}`);

  const { result } = renderHook(() => usePersonParam());

  act(() => result.current.close());
  expect(result.current.id).toBeUndefined();
  expect(window.location.search).toBe('?layers=1');
});

it('drops the name when a URL that it did not write names another Person', () => {
  const { rerender, result } = renderHook(() => usePersonParam());

  act(() => result.current.show(ID, 'Jan Botha'));
  rerender();
  expect(result.current.name).toBe('Jan Botha');

  window.history.replaceState(null, '', `/?person=${OTHER}`);
  rerender();
  expect(result.current).toMatchObject({ id: OTHER, name: undefined });
});

it('keeps the name when the URL catches up with a press', () => {
  const { rerender, result } = renderHook(() => usePersonParam());

  act(() => result.current.show(ID, 'Jan Botha'));
  rerender();
  rerender();
  expect(result.current.name).toBe('Jan Botha');
});

it('closes when the URL loses the param', () => {
  window.history.replaceState(null, '', `/?person=${ID}`);

  const { rerender, result } = renderHook(() => usePersonParam());

  window.history.replaceState(null, '', '/');
  rerender();
  expect(result.current.id).toBeUndefined();
});
