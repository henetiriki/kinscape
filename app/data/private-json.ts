/** Sets the header that keeps a response out of each cache (NFR-03). It replaces a header of the same name. */
const noStore = (response: Response): Response => {
  response.headers.set('Cache-Control', 'private, no-store');

  return response;
};

/**
 * A JSON response that no cache keeps (NFR-03). `privateJson()` sets the header after the caller's
 * init, so a caller header cannot replace it.
 */
export const privateJson = (body: unknown, init?: ResponseInit): Response =>
  noStore(Response.json(body, init));

/** A zip download that no cache keeps (NFR-03, NFR-04). The caller gives a file name that holds no quote. */
export const privateDownload = (
  body: ReadableStream<Uint8Array>,
  fileName: string
): Response =>
  noStore(
    new Response(body, {
      headers: {
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Type': 'application/zip',
      },
    })
  );
