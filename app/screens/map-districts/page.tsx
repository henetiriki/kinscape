import type { Metadata } from 'next';

import { MapDistrictsScreen } from '@ks/app/screens/map-districts/MapDistrictsScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, districts' };

const Page = async () => {
  await requireDevPage();

  return <MapDistrictsScreen />;
};

export default Page;
