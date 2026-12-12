import type { Metadata } from 'next';

import { MapPhoneSearchScreen } from '@ks/app/screens/map-phone-search/MapPhoneSearchScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, phone search' };

const Page = async () => {
  await requireDevPage();

  return <MapPhoneSearchScreen />;
};

export default Page;
