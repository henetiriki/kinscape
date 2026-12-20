import type { Metadata } from 'next';

import { MapNoPlaceScreen } from '@ks/app/screens/map-no-place/MapNoPlaceScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, ocean list' };

const Page = async () => {
  await requireDevPage();

  return <MapNoPlaceScreen look='list' />;
};

export default Page;
