import { describe, expect, it } from 'vitest';

import { privateDownload, privateJson } from '@ks/app/data/private-json';

// NFR-03, NFR-04. A download streams its body, names the file and no cache keeps it.
describe('privateDownload', () => {
  it('streams a zip as an attachment that no cache keeps', async () => {
    const body = new ReadableStream<Uint8Array>({
      start: controller => {
        controller.enqueue(new TextEncoder().encode('zip'));
        controller.close();
      },
    });
    const response = privateDownload(body, 'kinscape-2026-01-02.zip');

    expect(await response.text()).toBe('zip');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Content-Type')).toBe('application/zip');
    expect(response.headers.get('Content-Disposition')).toBe(
      'attachment; filename="kinscape-2026-01-02.zip"'
    );
  });
});

// NFR-03. A response with Tree data has `private, no-store`, and a caller cannot change it.
describe('privateJson', () => {
  it('sends a JSON body that no cache keeps', async () => {
    const response = privateJson({ a: 1 });

    expect(await response.json()).toEqual({ a: 1 });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Content-Type')).toContain('application/json');
  });

  it('keeps the status and drops a caller header for Cache-Control', () => {
    const response = privateJson(
      {},
      { headers: { 'Cache-Control': 'public' }, status: 404 }
    );

    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });
});
