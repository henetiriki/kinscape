import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from 'vitest';

/** Checks that a row's stylesheet takes the shared hover and pressed fills and the focus ring. */
export const expectRowStates = (css: string) => {
  const states = readFileSync(
    join(process.cwd(), 'app/components/foundation/row-states.module.css'),
    'utf8'
  );

  for (const [name, file] of [
    ['hoverFill', 'row-states'],
    ['pressFill', 'row-states'],
    ['ring', 'focus'],
  ]) {
    expect(css).toContain(
      `composes: ${name} from '@ks/app/components/foundation/${file}.module.css'`
    );
  }

  expect(states).toMatch(/hover[\s\S]*?background: var\(--surface-2\)/);
  expect(states).toMatch(/active[\s\S]*?background: var\(--segment\)/);
};
