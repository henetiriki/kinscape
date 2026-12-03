import type { Metadata } from 'next';

import { MapPhoneLandscapeScreen } from '@ks/app/screens/map-phone-landscape/MapPhoneLandscapeScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

export const metadata: Metadata = { title: 'Map, phone on its side' };

const Page = async () => {
  await requireDevPage();

  return <MapPhoneLandscapeScreen sources={loadAppData().sources} />;
};

export default Page;
