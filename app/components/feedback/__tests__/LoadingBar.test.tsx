import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { LoadingBar } from '@ks/app/components/feedback/LoadingBar';

// NFR-06
it.each(['xs', 's', 'm', 'l'] as const)(
  'draws a bar of the step %s and hides it from a screen reader',
  width => {
    render(<LoadingBar width={width} />);
    const bar = screen.getByTestId('loading-bar');

    expect(bar.getAttribute('data-width')).toBe(width);
    expect(bar.getAttribute('aria-hidden')).toBe('true');
    expect(bar.textContent).toBe('');
  }
);

// jsdom computes no CSS, so this reads the stylesheet.
// NFR-06
it.each(['xs', 's', 'm', 'l'] as const)(
  'sets the width of the step %s from its size.loading token',
  width => {
    const css = readFileSync(
      join(import.meta.dirname, '../LoadingBar.module.css'),
      'utf8'
    );

    expect(css).toMatch(
      new RegExp(
        `\\.bar\\[data-width='${width}'\\] \\{\\s*width: var\\(--size-loading-${width}\\);\\s*\\}`
      )
    );
  }
);
