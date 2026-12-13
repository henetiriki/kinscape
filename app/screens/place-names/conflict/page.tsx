import type { Metadata } from 'next';

import { PlaceNamesScreen } from '@ks/app/screens/place-names/PlaceNamesScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Place names, conflict' };

/** The dialog whose stand-in save reports another tab's save; the check presses Save. */
const Page = async () => {
  await requireDevPage();

  return <PlaceNamesScreen look='conflict' />;
};

export default Page;
