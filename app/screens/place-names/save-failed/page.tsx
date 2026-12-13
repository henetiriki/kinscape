import type { Metadata } from 'next';

import { PlaceNamesScreen } from '@ks/app/screens/place-names/PlaceNamesScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Place names, save failed' };

/** The dialog whose stand-in save fails; the check presses Save. */
const Page = async () => {
  await requireDevPage();

  return <PlaceNamesScreen look='save-failed' />;
};

export default Page;
