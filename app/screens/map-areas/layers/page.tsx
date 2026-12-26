import type { Metadata } from 'next';

import { MapAreasScreen } from '@ks/app/screens/map-areas/MapAreasScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, African areas, Layers' };

const Page = async () => {
  await requireDevPage();

  return <MapAreasScreen look='layers' />;
};

export default Page;
