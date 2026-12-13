import type { Metadata } from 'next';

import { PlaceNamesScreen } from '@ks/app/screens/place-names/PlaceNamesScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Place names, leave' };

/** The dialog; the check adds a row and presses Cancel, so the leave question shows. */
const Page = async () => {
  await requireDevPage();

  return <PlaceNamesScreen look='leave' />;
};

export default Page;
