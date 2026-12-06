import type { Metadata } from 'next';

import { ClickChainScreen } from '@ks/app/screens/pin-click-chain/ClickChainScreen';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Click popup, chain' };

const Page = async () => {
  await requireDevPage();

  return <ClickChainScreen look='chain' />;
};

export default Page;
