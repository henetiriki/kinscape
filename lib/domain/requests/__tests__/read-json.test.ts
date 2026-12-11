import { expect, it } from 'vitest';

import { readJson } from '@ks/lib/domain/requests/read-json.mts';

// NFR-03. Each Tree data fetcher reads its response here.
it('answers with the JSON of a response that is OK', async () => {
  await expect(
    readJson(Response.json([{ id: 'p1' }]), 'People')
  ).resolves.toEqual([{ id: 'p1' }]);
});

it('throws the request error of a response that is not OK', async () => {
  await expect(
    readJson(new Response(null, { status: 503 }), 'Pins')
  ).rejects.toMatchObject({
    message: 'Pins request failed: 503',
    status: 503,
  });
});
