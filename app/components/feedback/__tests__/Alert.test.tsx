import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Alert } from '@ks/app/components/feedback/Alert';
import { Banner } from '@ks/app/components/feedback/Banner';

// NFR-06
it('announces an error alert at once and the other tones politely', () => {
  const tones = ['error', 'warning', 'success', 'info'] as const;

  render(
    <>
      {tones.map(tone => (
        <Alert key={tone} title={tone} tone={tone}>
          Line {tone}
        </Alert>
      ))}
    </>
  );

  expect(screen.getByRole('alert').textContent).toBe('errorLine error');
  expect(screen.getAllByRole('status').map(node => node.textContent)).toEqual([
    'warningLine warning',
    'successLine success',
    'infoLine info',
  ]);
});

it('renders an untitled alert as the message alone, with the same role and class', () => {
  render(
    <>
      <Alert title='Title' tone='error'>
        Titled
      </Alert>
      <Alert tone='error'>Untitled</Alert>
    </>
  );

  const [titled, untitled] = screen.getAllByRole('alert');

  expect(untitled.textContent).toBe('Untitled');
  expect(untitled.className).toBe(titled.className);
});

// NFR-06
it('announces a banner politely and runs its one action', () => {
  const calls: string[] = [];

  render(
    <Banner action='Retry' icon='cloudOff' onAction={() => calls.push('retry')}>
      Terrain didn&apos;t load.
    </Banner>
  );

  expect(screen.getByRole('status').textContent).toBe(
    "Terrain didn't load.Retry"
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(calls).toEqual(['retry']);
});

// NFR-05
it('marks a placed banner for its phone position', () => {
  render(
    <Banner action='Retry' icon='cloudOff' placed>
      Terrain didn&apos;t load.
    </Banner>
  );

  expect(screen.getByRole('status').hasAttribute('data-placed')).toBe(true);
});

// Vitest keeps the class names of a style module stable. The stylesheet selects the look by these names.
it('keeps the shared class and the class of its tone', () => {
  render(<Alert tone='warning'>Careful</Alert>);

  const { classList } = screen.getByRole('status');

  expect(classList.contains('alert')).toBe(true);
  expect(classList.contains('warning')).toBe(true);
});

it('keeps the shape and banner classes on a banner and the action classes on its button', () => {
  render(
    <Banner action='Retry' icon='cloudOff'>
      Terrain didn&apos;t load.
    </Banner>
  );

  const banner = screen.getByRole('status');
  const action = screen.getByRole('button', { name: 'Retry' });

  expect(banner.classList.contains('shape')).toBe(true);
  expect(banner.classList.contains('banner')).toBe(true);
  expect(action.classList.contains('action')).toBe(true);
  expect(action.classList.contains('bannerAction')).toBe(true);
});

// NFR-05
it('marks a placed banner with an empty attribute and leaves a plain one unmarked', () => {
  const { rerender } = render(
    <Banner action='Retry' icon='cloudOff' placed>
      Terrain didn&apos;t load.
    </Banner>
  );

  expect(screen.getByRole('status').getAttribute('data-placed')).toBe('');

  rerender(
    <Banner action='Retry' icon='cloudOff'>
      Terrain didn&apos;t load.
    </Banner>
  );
  expect(screen.getByRole('status').hasAttribute('data-placed')).toBe(false);
});
