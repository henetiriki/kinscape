import type { Metadata } from 'next';

import { MapAreasScreen } from '@ks/app/screens/map-areas/MapAreasScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

export const metadata: Metadata = { title: 'Map, African areas' };

const Page = async () => {
  await requireDevPage();

  return <MapAreasScreen look='click' sources={loadAppData().sources} />;
};

export default Page;
