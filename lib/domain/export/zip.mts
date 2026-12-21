import { Zip, ZipDeflate } from 'fflate';

import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { ExportReads, PageRead } from '#ks/lib/domain/export/types.ts';

import { fromDay } from '#ks/lib/domain/boundaries/model.mts';
import { pinsGeojson } from '#ks/lib/domain/export/geojson.mts';
import { treeJson } from '#ks/lib/domain/export/tree-json.mts';

/** The bytes that the stream holds before it stops reading pages. */
const QUEUE_BYTES = 64 * 1024;

/** The name of the zip: `kinscape-<YYYY-MM-DD>.zip` (D4). */
export const exportFileName = (day: Day): string =>
  `kinscape-${fromDay(day)}.zip`;

type Fill = (write: (chunk: string) => void) => Promise<void>;

/** Resolves true when the reader wants more bytes, and false when the reader has cancelled. */
type Wanted = () => Promise<boolean>;

/** Adds one file to the zip, and fills it with the chunks of `fill`. The file ends before the next file starts. */
const addFile = async (zip: Zip, name: string, fill: Fill): Promise<void> => {
  const file = new ZipDeflate(name);
  const encoder = new TextEncoder();

  zip.add(file);
  await fill(chunk => file.push(encoder.encode(chunk)));
  file.push(new Uint8Array(0), true);
};

/** A page read that waits for the reader first. After a cancel it gives an empty page, which ends the page loop. */
const gate =
  <Row, Id>(read: PageRead<Row, Id>, wanted: Wanted): PageRead<Row, Id> =>
  async after =>
    (await wanted()) ? read(after) : [];

const gated = (reads: ExportReads, wanted: Wanted): ExportReads => ({
  persons: gate(reads.persons, wanted),
  pins: gate(reads.pins, wanted),
  placeNames: gate(reads.placeNames, wanted),
  places: gate(reads.places, wanted),
  relationships: gate(reads.relationships, wanted),
});

/** Writes the two files into the stream. A failed read errors the stream, unless the reader has cancelled it. */
const writeZip = async (
  controller: ReadableStreamDefaultController<Uint8Array>,
  reads: ExportReads,
  lookup: PolityLookup,
  day: Day,
  cancelled: () => boolean
): Promise<void> => {
  const zip = new Zip((error, chunk, final) => {
    // `enqueue` throws on a cancelled stream, and the zip has no reader left.
    if (cancelled()) {
      return;
    }

    /* v8 ignore next 4 -- fflate reports an error only for a misuse of the zip (a file added after the end); this code adds each file once, in order */
    if (error) {
      controller.error(error);

      return;
    }

    controller.enqueue(chunk);

    if (final) {
      controller.close();
    }
  });

  try {
    await addFile(zip, 'tree.json', write => treeJson(reads, day, write));
    await addFile(zip, 'pins.geojson', write =>
      pinsGeojson(reads, lookup, write)
    );
    zip.end();
  } catch (error) {
    zip.terminate();
    controller.error(error);
  }
};

/**
 * The zip of an export as a byte stream (NFR-04): `tree.json`, then `pins.geojson` (D8). The two files read
 * the pages one after the other, so the zip holds the data of one file at a time. The stream reads the next
 * page only while it holds less than `QUEUE_BYTES` unread, so a slow reader does not make it grow, and it
 * reads no page after a cancel. A failed read errors the stream.
 */
export const exportZip = (
  reads: ExportReads,
  lookup: PolityLookup,
  day: Day
): ReadableStream<Uint8Array> => {
  let cancelled = false;
  let wake = () => {};

  return new ReadableStream<Uint8Array>(
    {
      cancel: () => {
        cancelled = true;
        wake();
      },
      // The stream calls `pull` each time its queue has room again.
      pull: () => wake(),
      start: controller => {
        // `Number(null)` is 0: an errored stream has no room.
        const hasRoom = () => Number(controller.desiredSize) > 0;
        const wanted: Wanted = async () => {
          while (!cancelled && !hasRoom()) {
            await new Promise<void>(resolve => {
              wake = resolve;
            });
          }

          return !cancelled;
        };

        void writeZip(
          controller,
          gated(reads, wanted),
          lookup,
          day,
          () => cancelled
        );
      },
    },
    new ByteLengthQueuingStrategy({ highWaterMark: QUEUE_BYTES })
  );
};
