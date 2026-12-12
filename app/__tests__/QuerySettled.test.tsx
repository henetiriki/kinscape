import { useQuery } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { QueryProvider } from '@ks/app/QueryProvider';

// NFR-01: the marker is a test aid only. Data is synthetic.
const marker = () => document.querySelector('[data-e2e-settled]');

const Slow = ({ release }: { release: Promise<string> }) => {
  useQuery({ queryFn: () => release, queryKey: ['slow'] });

  return null;
};

afterEach(() => {
  vi.unstubAllEnvs();
});

it('renders no marker without NEXT_PUBLIC_E2E=1', async () => {
  vi.stubEnv('NEXT_PUBLIC_E2E', '');

  render(<QueryProvider>{null}</QueryProvider>);
  // The marker would show after the mount effect; wait for it.
  await new Promise(resolve => setTimeout(resolve, 20));

  expect(marker()).toBeNull();
});

it('shows the marker when no query is in flight', async () => {
  vi.stubEnv('NEXT_PUBLIC_E2E', '1');

  render(<QueryProvider>{null}</QueryProvider>);

  await waitFor(() => {
    expect(marker()).not.toBeNull();
  });
  expect(marker()).toHaveAttribute('hidden');
});

it('hides the marker while a query is in flight and shows it when the query ends', async () => {
  vi.stubEnv('NEXT_PUBLIC_E2E', '1');

  let finish: (value: string) => void = () => {};
  const release = new Promise<string>(resolve => {
    finish = resolve;
  });

  render(
    <QueryProvider>
      <Slow release={release} />
    </QueryProvider>
  );
  await new Promise(resolve => setTimeout(resolve, 20));

  expect(marker()).toBeNull();

  finish('done');

  await waitFor(() => {
    expect(marker()).not.toBeNull();
  });
});
