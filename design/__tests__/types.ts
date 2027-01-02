import type { DOMWindow } from 'jsdom';
import type * as ReactNamespace from 'react';

/** A JSDOM window with React 18 and the board helpers, as `boardPage` builds it. */
export type Page = DOMWindow & {
  KinScape: Record<string, unknown>;
  KinScapeBoard: {
    [helper: string]: unknown;
    drawn: (html: string) => unknown;
    mount: (html: string) => unknown;
  };
  React: typeof ReactNamespace;
};
