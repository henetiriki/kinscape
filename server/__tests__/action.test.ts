import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { TreeRepository } from '@ks/server/trees/types.ts';

import { adapters, jar } from '@ks/__tests__/cookie-mocks';
import { addTreeAccounts } from '@ks/__tests__/tree-accounts';
import { err, ok } from '@ks/lib/domain/result/result.mts';
import { treeAction } from '@ks/server/action.mts';
import { SESSION_COOKIE } from '@ks/server/auth/sessions.mts';

const setup = async () => {
  const { scopes, sessions, store, tokens } = await addTreeAccounts(['A']);

  adapters.current = { sessions, store };

  const body = vi.fn(
    async (repository: TreeRepository, input: { n: number }) =>
      input.n < 0
        ? err('negative')
        : ok({
            n: input.n,
            tree: repository.tree.name,
            viewer: repository.viewer,
          })
  );

  jar.get.mockReturnValue({ value: tokens.A });

  return {
    a: scopes.A,
    action: treeAction(z.object({ n: z.number() }), body),
    body,
  };
};

// NFR-09, NFR-10
describe('treeAction', () => {
  it('runs the body on the cookie’s Viewer and Tree with parsed input', async () => {
    const { a, action } = await setup();

    expect(await action({ n: 1 })).toEqual({
      ok: true,
      value: { n: 1, tree: 'Tree A', viewer: { accountId: a.accountId } },
    });
    expect(jar.get).toHaveBeenCalledWith(SESSION_COOKIE);
  });

  it('passes the body’s own error through', async () => {
    const { action } = await setup();

    expect(await action({ n: -1 })).toEqual({ error: 'negative', ok: false });
  });

  it('returns invalid, without running the body, for bad input', async () => {
    const { action, body } = await setup();

    expect(await action({ n: 'x' })).toEqual({ error: 'invalid', ok: false });
    expect(body).not.toHaveBeenCalled();
  });

  it('returns not-found, without running the body, with no cookie', async () => {
    const { action, body } = await setup();

    jar.get.mockReturnValue(undefined);

    expect(await action({ n: 1 })).toEqual({ error: 'not-found', ok: false });
    expect(body).not.toHaveBeenCalled();
  });

  it.each([
    ['no cookie', undefined],
    ['a forged cookie', { value: 'x'.repeat(43) }],
  ])('checks the Tree before the input, with %s', async (_what, cookie) => {
    const { action, body } = await setup();

    jar.get.mockReturnValue(cookie);

    expect(await action({ n: 'x' })).toEqual({ error: 'not-found', ok: false });
    expect(body).not.toHaveBeenCalled();
  });
});
