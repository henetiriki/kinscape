import type { Metadata } from 'next';

import { MapPhoneSheetScreen } from '@ks/app/screens/map-phone-sheet/MapPhoneSheetScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, phone sheet' };

const Page = async () => {
  await requireDevPage();

  return <MapPhoneSheetScreen />;
};

export default Page;
