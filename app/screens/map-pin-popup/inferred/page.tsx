import type { Metadata } from 'next';

import { MapPinPopupScreen } from '@ks/app/screens/map-pin-popup/MapPinPopupScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Pin popup, inferred Place' };

const Page = async () => {
  await requireDevPage();

  return <MapPinPopupScreen look='inferred' />;
};

export default Page;
