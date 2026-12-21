import type { MenuEntry } from '#ks/app/components/overlays/types.ts';

/** The sample account of the account Menu. The design cards and the tests of the Menu show the same entries. */
export const ACCOUNT: {
  email: string;
  footer: string;
  groups: MenuEntry[][];
} = {
  email: 'researcher@example.com',
  footer: 'Last backup: today, 02:00',
  groups: [
    [
      {
        detail: 'JSON and GeoJSON',
        icon: 'export',
        id: 'export',
        label: 'Export',
      },
      { icon: 'document', id: 'sources', label: 'Sources' },
    ],
    [
      { disabled: true, icon: 'signOut', id: 'out', label: 'Sign out' },
      { icon: 'info', id: 'about', label: 'About' },
    ],
  ],
};
