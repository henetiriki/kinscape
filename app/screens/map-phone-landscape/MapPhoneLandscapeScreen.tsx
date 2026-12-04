'use client';

import type { Source } from '@ks/lib/domain/boundaries/types.ts';

import { MapFrame } from '@ks/app/screens/map-frame';
import { Credits } from '@ks/features/map/components/Credits';

const noop = () => {};

/**
 * The board `map-phone-landscape` shows the map on a phone on its side. The Layers button sits beside
 * the search pill, and the credits line sits above the collapsed Map date sheet. On a desktop, the
 * credits line is collapsible in its slot.
 */
export const MapPhoneLandscapeScreen = ({ sources }: { sources: Source[] }) => (
  <MapFrame
    credits={phone => (
      <Credits
        collapsible={!phone}
        onOpenAttributions={noop}
        showPolities
        sources={sources}
      />
    )}
  />
);
