import type { Metadata } from 'next';

import { PlaceNamesScreen } from '@ks/app/screens/place-names/PlaceNamesScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Place names, no name yet' };

const Page = async () => {
  await requireDevPage();

  return <PlaceNamesScreen look='empty' />;
};

export default Page;
