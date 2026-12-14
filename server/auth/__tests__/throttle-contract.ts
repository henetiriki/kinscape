import { afterEach, describe, expect, it } from 'vitest';

import type { ThrottleStore } from '@ks/lib/domain/auth/types.ts';

import { countFailure, emailKey, mayTry } from '@ks/server/auth/throttle.mts';

const MINUTE = 60_000;
const START = new Date('2030-01-01T00:00:00Z');

type Made = { close: () => Promise<void>; store: ThrottleStore };

/** The throttle rules over any store, with a fake clock. */
export const runThrottleContract = (
  name: string,
  make: () => Promise<Made>
) => {
  // NFR-03
  describe(`throttle on ${name}`, () => {
    let made: Made | undefined;
    let time = START.getTime();

    const setup = async () => {
      made = await make();
      time = START.getTime();

      return {
        at: (minutes: number, seconds = 0) => {
          time = START.getTime() + minutes * MINUTE + seconds * 1000;
        },
        now: () => new Date(time),
        store: made.store,
      };
    };

    afterEach(async () => {
      await made?.close();
      made = undefined;
    });

    it('allows an email with 4 failures in 15 minutes', async () => {
      const { now, store } = await setup();

      for (let i = 0; i < 4; i += 1) {
        await countFailure(store, now(), 'a@example.test');
      }

      expect(await mayTry(store, now(), 'a@example.test')).toBe(true);
    });

    it('refuses at the fifth failure and allows again 15 minutes later', async () => {
      const { at, now, store } = await setup();

      for (let i = 0; i < 5; i += 1) {
        await countFailure(store, now(), 'a@example.test');
      }

      expect(await mayTry(store, now(), 'a@example.test')).toBe(false);

      at(14, 59);

      expect(await mayTry(store, now(), 'a@example.test')).toBe(false);

      at(15);

      expect(await mayTry(store, now(), 'a@example.test')).toBe(true);
    });

    it('refuses spread-out failures until 15 minutes after the fifth', async () => {
      const { at, now, store } = await setup();

      for (const minute of [0, 4, 8, 12, 14]) {
        at(minute);
        await countFailure(store, now(), 'a@example.test');
      }

      at(28, 59);

      expect(await mayTry(store, now(), 'a@example.test')).toBe(false);

      at(29);

      expect(await mayTry(store, now(), 'a@example.test')).toBe(true);
    });

    it('allows 5 failures spread over more than 15 minutes', async () => {
      const { at, now, store } = await setup();

      for (let i = 0; i < 5; i += 1) {
        at(i * 4);
        await countFailure(store, now(), 'a@example.test');

        expect(await mayTry(store, now(), 'a@example.test')).toBe(true);
      }
    });

    it('does not refuse another email', async () => {
      const { now, store } = await setup();

      for (let i = 0; i < 5; i += 1) {
        await countFailure(store, now(), 'a@example.test');
      }

      expect(await mayTry(store, now(), 'b@example.test')).toBe(true);
    });

    it('counts mixed case and spaces as one email', async () => {
      const { now, store } = await setup();
      const typed = ['A@example.test', ' a@EXAMPLE.test', 'a@example.test '];

      for (const email of [...typed, ...typed]) {
        await countFailure(store, now(), email);
      }

      expect(await mayTry(store, now(), 'a@example.test')).toBe(false);
      expect(emailKey('A@example.test')).toBe(emailKey(' a@example.test '));
    });

    it('removes one failure by email and time, and no other', async () => {
      const { at, now, store } = await setup();
      const key = emailKey('a@example.test');

      await countFailure(store, now(), 'a@example.test');
      await countFailure(store, now(), 'a@example.test');
      at(1);
      await countFailure(store, now(), 'a@example.test');
      await countFailure(store, now(), 'b@example.test');
      await store.remove(key, new Date(START.getTime()));

      expect(await store.since(key, START)).toEqual([
        START,
        new Date(START.getTime() + MINUTE),
      ]);
      expect(await store.since(emailKey('b@example.test'), START)).toHaveLength(
        1
      );

      await store.remove(key, new Date(START.getTime() + 5 * MINUTE));

      expect(await store.since(key, START)).toHaveLength(2);
    });

    it('forgets failures older than 30 minutes', async () => {
      const { at, now, store } = await setup();

      for (let i = 0; i < 5; i += 1) {
        await countFailure(store, now(), 'a@example.test');
      }

      at(31);
      await countFailure(store, now(), 'b@example.test');

      expect(
        await store.since(emailKey('a@example.test'), new Date(START.getTime()))
      ).toEqual([]);
    });

    it('keeps a failure that is exactly 30 minutes old', async () => {
      const { at, now, store } = await setup();

      await countFailure(store, now(), 'a@example.test');
      at(30);
      await countFailure(store, now(), 'b@example.test');

      expect(await store.since(emailKey('a@example.test'), START)).toEqual([
        START,
      ]);
    });

    it('removes the failure of one email when two emails failed at the same time', async () => {
      const { now, store } = await setup();

      await countFailure(store, now(), 'b@example.test');
      await countFailure(store, now(), 'a@example.test');
      await store.remove(emailKey('a@example.test'), START);

      expect(await store.since(emailKey('a@example.test'), START)).toEqual([]);
      expect(await store.since(emailKey('b@example.test'), START)).toEqual([
        START,
      ]);
    });

    it('removes nothing when no row holds the failure', async () => {
      const { at, now, store } = await setup();
      const key = emailKey('a@example.test');

      await countFailure(store, now(), 'a@example.test');
      await countFailure(store, now(), 'b@example.test');
      at(1);
      await countFailure(store, now(), 'a@example.test');
      await store.remove(key, new Date(START.getTime() + 5 * MINUTE));
      await store.remove(emailKey('c@example.test'), START);

      expect(await store.since(key, START)).toHaveLength(2);
      expect(await store.since(emailKey('b@example.test'), START)).toHaveLength(
        1
      );
    });

    it('gives the failures in time order, whatever the order they were added', async () => {
      const { at, now, store } = await setup();
      const minutes = [3, 1, 5, 2, 4];

      for (const minute of minutes) {
        at(minute);
        await countFailure(store, now(), 'a@example.test');
      }

      expect(await store.since(emailKey('a@example.test'), START)).toEqual(
        [1, 2, 3, 4, 5].map(
          minute => new Date(START.getTime() + minute * MINUTE)
        )
      );
    });

    it('gives only the failures at or after the date', async () => {
      const { at, now, store } = await setup();
      const key = emailKey('a@example.test');

      for (const minute of [0, 5, 10]) {
        at(minute);
        await countFailure(store, now(), 'a@example.test');
      }

      expect(
        await store.since(key, new Date(START.getTime() + 5 * MINUTE))
      ).toEqual([
        new Date(START.getTime() + 5 * MINUTE),
        new Date(START.getTime() + 10 * MINUTE),
      ]);
      expect(
        await store.since(key, new Date(START.getTime() + 11 * MINUTE))
      ).toEqual([]);
    });

    it('keys an email by the SHA-256 of its trimmed, lower-cased text', () => {
      expect(emailKey(' A@Example.test ')).toBe(
        '16cf3de9fd08355b5c5d128e2ab1051836fe3c6ce88c76de8d2ad17649c3e3a7'
      );
    });

    it('allows 5 failures whose first and fifth are exactly 15 minutes apart', async () => {
      const { at, now, store } = await setup();

      for (const minute of [0, 4, 8, 12, 15]) {
        at(minute);
        await countFailure(store, now(), 'a@example.test');
      }

      at(16);

      expect(await mayTry(store, now(), 'a@example.test')).toBe(true);
    });
  });
};
