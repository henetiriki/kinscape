import type { Metadata } from 'next';

import { MapContestedScreen } from '@ks/app/screens/map-contested/MapContestedScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, contested claims, search' };

const Page = async () => {
  await requireDevPage();

  return <MapContestedScreen look='search' />;
};

export default Page;
