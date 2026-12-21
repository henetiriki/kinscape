import { describe, expect, it, vi } from 'vitest';

import { eachPage } from '@ks/lib/domain/export/pages.mts';

// NFR-04
describe('eachPage', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));

  /** A read of pages of two rows, after the id `after`. */
  const read = vi.fn(async (after?: string) => {
    const start =
      after === undefined ? 0 : rows.findIndex(r => r.id === after) + 1;

    return rows.slice(start, start + 2);
  });

  it('gives each row once, one page at a time, and stops at the first empty page', async () => {
    const pages: string[][] = [];

    await eachPage(
      read,
      row => row.id,
      page => pages.push(page.map(r => r.id))
    );

    expect(pages).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
    expect(read.mock.calls).toEqual([[], ['b'], ['d'], ['e']]);
  });

  it('visits no page for an empty read', async () => {
    const visit = vi.fn();

    await eachPage(
      async () => [],
      () => '',
      visit
    );

    expect(visit).not.toHaveBeenCalled();
  });
});
