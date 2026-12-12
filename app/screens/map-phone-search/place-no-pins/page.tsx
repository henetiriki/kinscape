import type { Metadata } from 'next';

import { MapPhoneSearchScreen } from '@ks/app/screens/map-phone-search/MapPhoneSearchScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = {
  title: 'Map, phone search, Place with no pins',
};

const Page = async () => {
  await requireDevPage();

  return <MapPhoneSearchScreen look='place-no-pins' />;
};

export default Page;
