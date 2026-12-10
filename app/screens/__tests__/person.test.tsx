import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@ks/server/auth/current.mts', () => ({
  requireDevPage: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { QueryProvider } from '@ks/app/QueryProvider';
import { saveConflict } from '@ks/app/screens/person-actions';
import Conflict from '@ks/app/screens/person-conflict/page';
import { accountInitial } from '@ks/lib/domain/auth/initial.mts';

// PPL-01
describe('the Person screens', () => {
  it('person-conflict shows the synthetic Person', async () => {
    render(<QueryProvider>{await Conflict()}</QueryProvider>);

    expect(
      screen.getByRole('heading', { name: 'Edit Maria Magdalena du Toit' })
    ).toBeVisible();
  });

  it('person-conflict shows the avatar letter of the sample email', async () => {
    render(<QueryProvider>{await Conflict()}</QueryProvider>);

    expect(
      screen.getByRole('button', { name: 'Account menu' }).textContent
    ).toBe(accountInitial('researcher@example.com'));
  });

  it('gives Save an outcome that saves nothing', async () => {
    expect(await saveConflict()).toEqual({ error: 'conflict', ok: false });
  });
});
