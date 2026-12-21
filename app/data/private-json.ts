const NO_STORE = 'private, no-store';

/**
 * A JSON response that no cache keeps (NFR-03). `privateJson()` sets the header after the caller's
 * init, so a caller header cannot replace it.
 */
export const privateJson = (body: unknown, init?: ResponseInit): Response => {
  const response = Response.json(body, init);

  response.headers.set('Cache-Control', NO_STORE);

  return response;
};

/** A zip download that no cache keeps (NFR-03, NFR-04). The caller gives a file name that holds no quote. */
export const privateDownload = (
  body: ReadableStream<Uint8Array>,
  fileName: string
): Response =>
  new Response(body, {
    headers: {
      'Cache-Control': NO_STORE,
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Type': 'application/zip',
    },
  });
