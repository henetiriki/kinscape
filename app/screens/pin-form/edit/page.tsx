import type { Metadata } from 'next';

import { PinFormScreen } from '@ks/app/screens/pin-form/PinFormScreen';
import { parsePinId, parsePlaceId } from '@ks/lib/domain/ids/ids.mts';
import { requireDevPage } from '@ks/server/auth/current.mts';

export const metadata: Metadata = { title: 'Edit a pin' };

// A synthetic Pin id. Each design state routes `/data/pins/{id}/edit`, so the page reads no Pin of the Tree.
const PIN_ID = parsePinId('01900000-0000-7000-b000-0000000000d1')!;
// The synthetic Place of the Pin: `pin-edit-place` routes `/data/places` with its name.
const PLACE_ID = parsePlaceId('01900000-0000-7000-a000-0000000000c1')!;
// The Pin is an object, so its identity is stable between renders: the screen's effect runs once.
const PIN = { id: PIN_ID, placeId: PLACE_ID };

const Page = async () => {
  await requireDevPage();

  return <PinFormScreen pin={PIN} />;
};

export default Page;
