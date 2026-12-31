// The map files that the server page and the map both name. A server component gets a client
// reference, not the value, from a `'use client'` file, so the names live here.

export const BOUNDARY_FILE = '/map/polities.geojson';

export const GLYPHS = '/glyphs/{fontstack}/{range}.pbf';

export const LABEL_FONT = 'Public Sans SemiBold';

/** The files that the page asks for in its `<head>` (NFR-02): they hold up the end of the first load. */
export const EARLY_FILES = [
  BOUNDARY_FILE,
  GLYPHS.replace('{fontstack}', LABEL_FONT).replace('{range}', '0-255'),
];
