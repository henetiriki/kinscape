import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import type { SessionStore } from '@ks/lib/domain/auth/types.ts';
import type { MakeStore } from '@ks/server/auth/__tests__/types.ts';

import { parseAccountId } from '@ks/lib/domain/ids/ids.mts';
import { openWithClock, START } from '@ks/server/auth/__tests__/store-clock.ts';
import {
  endSession,
  resumeSession,
  startSession,
} from '@ks/server/auth/sessions.mts';

export const ACCOUNT = parseAccountId('00000000-0000-4000-8000-0000000000a1')!;
export const OTHER = parseAccountId('00000000-0000-4000-8000-0000000000a2')!;

const DAY = 86_400_000;

const hashOf = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const startAccount = (store: SessionStore, now: () => Date) =>
  startSession(store, now, { accountId: ACCOUNT, email: 'a@example.test' });

/** Starts a session for `OTHER`, runs `wait`, then starts one for `ACCOUNT`. Returns the first row's hash. */
const startOtherThenAccount = async (
  store: SessionStore,
  now: () => Date,
  wait: () => void
) => {
  const old = await startSession(store, now, {
    accountId: OTHER,
    email: 'o@example.test',
  });

  wait();
  await startAccount(store, now);

  return hashOf(old);
};

/** Runs `step` on days 20, 40, 60 and 80. */
const atEachStep = async (
  at: (n: number) => void,
  step: () => Promise<unknown>
) => {
  for (const n of [20, 40, 60, 80]) {
    at(n);
    await step();
  }
};

/** The session rules over any store; the factory seeds Accounts `ACCOUNT` and `OTHER`. */
export const runSessionContract = (
  name: string,
  make: MakeStore<SessionStore>
) => {
  // NFR-03
  describe(`sessions on ${name}`, () => {
    const setup = openWithClock(make, DAY);

    it('stores the token’s SHA-256, not the token', async () => {
      const { now, store } = await setup();
      const token = await startAccount(store, now);
      const hash = hashOf(token);

      expect(await store.find(token)).toBeUndefined();
      expect(await store.find(hash)).toMatchObject({
        accountId: ACCOUNT,
        email: 'a@example.test',
        tokenHash: hash,
      });
    });

    it('gives each sign-in a new token and its own row', async () => {
      const { now, store } = await setup();
      const who = { accountId: ACCOUNT, email: 'a@example.test' };
      const first = await startSession(store, now, who);
      const second = await startSession(store, now, who);

      expect(first).not.toBe(second);
      expect(await resumeSession(store, now, first)).toEqual(who);
      expect(await resumeSession(store, now, second)).toEqual(who);
    });

    it('accepts a session used within 30 days, and renews it', async () => {
      const { at, now, store } = await setup();
      const token = await startAccount(store, now);

      at(29);
      expect(await resumeSession(store, now, token)).toBeDefined();
      at(58);
      expect(await resumeSession(store, now, token)).toBeDefined();
    });

    it('refuses a session last used 31 days ago and deletes its row', async () => {
      const { at, now, store } = await setup();
      const token = await startAccount(store, now);

      at(31);
      expect(await resumeSession(store, now, token)).toBeUndefined();
      at(0);
      expect(await resumeSession(store, now, token)).toBeUndefined();
    });

    it('refuses a session created 91 days ago, however often used', async () => {
      const { at, now, store } = await setup();
      const token = await startAccount(store, now);

      await atEachStep(at, async () => {
        expect(await resumeSession(store, now, token)).toBeDefined();
      });

      at(91);
      expect(await resumeSession(store, now, token)).toBeUndefined();
    });

    it('does not let renewal pass the 90-day cap', async () => {
      const { at, now, store } = await setup();
      const token = await startAccount(store, now);

      await atEachStep(at, () => resumeSession(store, now, token));

      const hash = hashOf(token);

      expect((await store.find(hash))?.expiresAt).toEqual(
        new Date(START.getTime() + 90 * DAY)
      );
    });

    it('refuses an ended session', async () => {
      const { now, store } = await setup();
      const token = await startAccount(store, now);

      await endSession(store, token);
      expect(await resumeSession(store, now, token)).toBeUndefined();
    });

    it('ends a session once, and ending a malformed token does nothing', async () => {
      const { now, store } = await setup();
      const token = await startAccount(store, now);

      await endSession(store, token);
      await endSession(store, token);
      await endSession(store, 'not a token');
      expect(await resumeSession(store, now, token)).toBeUndefined();
    });

    it('renews nothing for an unknown hash', async () => {
      const { store } = await setup();

      await store.renew('0'.repeat(64), new Date(START));
      expect(await store.find('0'.repeat(64))).toBeUndefined();
    });

    it('refuses a malformed or unknown token', async () => {
      const { now, store } = await setup();

      expect(await resumeSession(store, now, '')).toBeUndefined();
      expect(await resumeSession(store, now, 'x'.repeat(43))).toBeUndefined();
      expect(await resumeSession(store, now, 'a b')).toBeUndefined();
    });

    it('deletes a row whose expiry is exactly the time a session starts', async () => {
      const { at, now, store } = await setup();
      const oldHash = await startOtherThenAccount(store, now, () => at(30));

      expect(await store.find(oldHash)).toBeUndefined();
    });

    it('keeps a row that expires after the removal time', async () => {
      const { now, store } = await setup();
      const kept = await startSession(store, now, {
        accountId: OTHER,
        email: 'o@example.test',
      });
      const keptHash = hashOf(kept);

      await store.removeExpired(new Date(START.getTime() + 30 * DAY - 1));

      expect(await store.find(keptHash)).toMatchObject({
        accountId: OTHER,
        email: 'o@example.test',
        tokenHash: keptHash,
      });
    });

    it('refuses a session at the moment it expires', async () => {
      const { at, now, store } = await setup();
      const token = await startAccount(store, now);

      at(30);
      expect(await resumeSession(store, now, token)).toBeUndefined();
    });

    it('refuses a session at the moment it is 90 days old, whatever its expiry', async () => {
      const { at, now, store } = await setup();
      const token = 'a'.repeat(43);
      const tokenHash = hashOf(token);

      await store.add({
        accountId: ACCOUNT,
        createdAt: START,
        email: 'a@example.test',
        expiresAt: new Date(START.getTime() + 200 * DAY),
        tokenHash,
      });

      // No resume before day 90: a resume renews the expiry, and the 90-day cap then ends the session.
      at(90);
      expect(await resumeSession(store, now, token)).toBeUndefined();
      expect(await store.find(tokenHash)).toBeUndefined();
    });

    it('deletes every expired row when a session starts', async () => {
      const { at, now, store } = await setup();
      const oldHash = await startOtherThenAccount(store, now, () => at(40));

      expect(await store.find(oldHash)).toBeUndefined();
    });
  });
};
