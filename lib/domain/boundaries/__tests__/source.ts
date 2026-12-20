import type { Source } from '@ks/lib/domain/boundaries/types';

/** A synthetic row of `data/sources.json`. */
export const source = (id: string): Source => ({
  attribution: 'a',
  author: 'b',
  dateChecked: '2026-01-01',
  id,
  layer: 'l',
  licence: 'CC0-1.0',
  licenceLink: 'https://example.org',
  processing: 'none',
  title: id,
});
