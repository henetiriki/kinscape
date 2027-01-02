import type { DOMWindow } from 'jsdom';
import type * as ReactNamespace from 'react';

import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BOARD_DIR } from '@ks/scripts/design-export.mts';

export type Page = DOMWindow & {
  KinScape: Record<string, unknown>;
  KinScapeBoard: {
    [helper: string]: unknown;
    drawn: (html: string) => unknown;
    mount: (html: string) => unknown;
  };
  React: typeof ReactNamespace;
};

export const read = (file: string) =>
  readFileSync(join(process.cwd(), file), 'utf8');

/**
 * A page with React 18 from its UMD build, which is the React that the exporter gives a board, and
 * `board-helpers.js`. The script is a classic script that sets a global on `window`, as on a board.
 */
export const boardPage = (): Page => {
  const dom = new JSDOM('<!doctype html>', {
    runScripts: 'outside-only',
    virtualConsole: new VirtualConsole(),
  });

  dom.window.eval(read('node_modules/react-18/umd/react.development.js'));
  dom.window.eval(read(`${BOARD_DIR}/board-helpers.js`));

  return dom.window as Page;
};
