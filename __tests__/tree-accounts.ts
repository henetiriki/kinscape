import type { TreeScope } from '@ks/lib/domain/trees/types.ts';

import { memorySessions } from '@ks/server/auth/memory-sessions.mts';
import { startSession } from '@ks/server/auth/sessions.mts';
import { memoryStore } from '@ks/server/trees/memory-store.mts';
import { openTree } from '@ks/server/trees/repository.mts';

/**
 * Adds one Account for each subject, each with a Tree and a session. `open` returns the opened Tree
 * of a subject. All data is synthetic.
 */
export const addTreeAccounts = async <Subject extends string>(
  subjects: readonly Subject[]
) => {
  const store = memoryStore();
  const sessions = memorySessions();
  const tokens = {} as Record<Subject, string>;
  const scopes = {} as Record<Subject, TreeScope>;

  for (const subject of subjects) {
    const added = await store.addAccount({
      issuer: 'test',
      subject,
      treeName: `Tree ${subject}`,
    });

    if (!added.ok) {
      throw new Error('setup failed');
    }

    scopes[subject] = added.value;
    tokens[subject] = await startSession(sessions, () => new Date(), {
      accountId: added.value.accountId,
      email: `${subject}@example.test`,
    });
  }

  return {
    open: async (subject: Subject) => {
      const opened = await openTree({ sessions, store }, tokens[subject]);

      if (!opened.ok) {
        throw new Error('open failed');
      }

      return opened.value;
    },
    scopes,
    sessions,
    store,
    tokens,
  };
};
