import { expect, it, vi } from 'vitest';

import {
  NO_PIN,
  OTHER_PIN,
  overrideStore,
  setupRoute,
} from '@ks/app/__tests__/pin-trees';

/** One call of the route under test. */
type Ask = () => Promise<Response>;

const SECRET = 'Ana Smit, born 1820';

const answerOf = async (response: Response) => ({
  body: await response.text(),
  status: response.status,
});

/** A case of the Data routes that read a Tree. Each takes the `ask` of its route. */
export const noSessionCase = (ask: Ask) =>
  it('answers 401 with no body when there is no session', async () => {
    await setupRoute();

    expect(await answerOf(await ask())).toEqual({
      body: '',
      status: 401,
    });
  });

export const noTreeCase = (ask: Ask) =>
  it('answers 401 with no body when the session has no Tree', async () => {
    const { signInAs, store } = await setupRoute();

    signInAs('a');
    overrideStore(store, { findTrees: async () => [] });

    expect(await answerOf(await ask())).toEqual({
      body: '',
      status: 401,
    });
  });

export const noStoreCase = (ask: Ask) =>
  it('sets Cache-Control to private, no-store', async () => {
    const { signInAs } = await setupRoute();

    signInAs('a');

    expect((await ask()).headers.get('Cache-Control')).toBe(
      'private, no-store'
    );
  });

/** Makes the read `read` of the store throw `thrown`, calls the route, and returns the log spy and the response. */
const callWithFailingRead = async (ask: Ask, read: string, thrown: unknown) => {
  const { signInAs, store } = await setupRoute();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});

  signInAs('a');
  overrideStore(store, {
    [read]: async () => {
      throw thrown;
    },
  });

  return { error, response: await ask() };
};

/** `leak` matches the parts of the thrown message that no log may hold. */
export const readThrowsCase = (
  ask: Ask,
  read: string,
  { leak = /Ana|Smit|1820/, message = SECRET } = {}
) =>
  it('answers 500 with no body and logs the error name only when a read throws', async () => {
    const { error, response } = await callWithFailingRead(
      ask,
      read,
      new TypeError(message)
    );

    expect(await answerOf(response)).toEqual({ body: '', status: 500 });
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(error.mock.calls)).not.toMatch(leak);
    expect(JSON.stringify(error.mock.calls)).toContain('TypeError');
  });

export const readThrowsNonErrorCase = (ask: Ask, read: string, label: string) =>
  it('logs "unknown" when a read throws a value that is not an Error', async () => {
    const { error, response } = await callWithFailingRead(ask, read, SECRET);

    expect(response.status).toBe(500);
    expect(error).toHaveBeenCalledWith(label, 'unknown');
  });

/** The Pin routes answer one 404 for an id that is no UUID, no Pin or a Pin of another Tree. */
export const sameNotFoundCase = (ask: (id: string) => Promise<Response>) =>
  it('answers the same 404 with no body for no UUID, no Pin and a Pin of another Tree', async () => {
    const { signInAs } = await setupRoute();

    signInAs('a');

    for (const id of ['not-a-uuid', NO_PIN, OTHER_PIN]) {
      expect(await answerOf(await ask(id))).toEqual({
        body: '',
        status: 404,
      });
    }
  });

/** A Pin route answers 404 when a row that the Pin needs is missing. `what` has the verb: "the Place of the Pin is". */
export const missingRowCase = (ask: Ask, what: string, read: string) =>
  it(`answers 404 with no body when ${what} missing`, async () => {
    const { signInAs, store } = await setupRoute();

    signInAs('a');
    overrideStore(store, { [read]: async () => undefined });

    expect(await answerOf(await ask())).toEqual({
      body: '',
      status: 404,
    });
  });

/** Signs in as `a`, calls the route, expects 200 and returns the JSON body. */
export const bodyForA = async (ask: Ask) => {
  const { signInAs } = await setupRoute();

  signInAs('a');

  const response = await ask();
  const body = (await response.json()) as Record<string, unknown>;

  expect(response.status).toBe(200);

  return body;
};
