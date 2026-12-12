import type { Metadata } from 'next';

import { MapPhoneSearchScreen } from '@ks/app/screens/map-phone-search/MapPhoneSearchScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Map, phone search' };

const Page = async ({
  searchParams,
}: {
  searchParams: Promise<{ variant?: string | string[] }>;
}) => {
  await requireDevPage();

  const { variant } = await searchParams;

  return (
    <MapPhoneSearchScreen
      variant={variant === 'place-no-pins' ? variant : undefined}
    />
  );
};

export default Page;
