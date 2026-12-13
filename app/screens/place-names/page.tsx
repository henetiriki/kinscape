import type { Metadata } from 'next';

import { PlaceNamesScreen } from '@ks/app/screens/place-names/PlaceNamesScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Place names' };

const Page = async () => {
  await requireDevPage();

  return <PlaceNamesScreen look='names' />;
};

export default Page;
