import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { ProgressBar } from '@ks/app/components/feedback/ProgressBar';

// NFR-06
it('clamps the progress bar to 0 to 100 and names it', () => {
  const { rerender } = render(
    <>
      <span id='name'>Loading</span>
      <ProgressBar labelledBy='name' value={45} />
    </>
  );
  const bar = () => screen.getByRole('progressbar');

  expect(bar().getAttribute('aria-valuenow')).toBe('45');
  expect(bar().getAttribute('aria-valuemin')).toBe('0');
  expect(bar().getAttribute('aria-valuemax')).toBe('100');
  expect(bar().getAttribute('aria-labelledby')).toBe('name');

  rerender(<ProgressBar labelledBy='name' value={140} />);
  expect(bar().getAttribute('aria-valuenow')).toBe('100');
  rerender(<ProgressBar labelledBy='name' value={-3} />);
  expect(bar().getAttribute('aria-valuenow')).toBe('0');
});

// NFR-06
it('fills the track to the clamped value', () => {
  const { rerender } = render(<ProgressBar labelledBy='name' value={45} />);
  const bar = () => screen.getByRole('progressbar');
  // eslint-disable-next-line testing-library/no-node-access -- the fill span has no role; the test reads its inline width
  const fill = () => bar().firstElementChild as HTMLElement;

  expect(fill().style.width).toBe('45%');

  rerender(<ProgressBar labelledBy='name' value={140} />);
  expect(fill().style.width).toBe('100%');
  rerender(<ProgressBar labelledBy='name' value={-3} />);
  expect(fill().style.width).toBe('0%');
});
