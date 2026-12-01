import { render, screen } from '@testing-library/react';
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
