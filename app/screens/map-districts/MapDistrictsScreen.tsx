'use client';

import {
  AreasPanel,
  DISTRICTS_GROUPS,
  MapFrame,
  noop,
} from '@ks/app/screens/map-frame';
import { Credits } from '@ks/features/map/components/Credits';

/**
 * The boards `map-districts` and `map-districts-phone`: the map screen on 14 June 1901 over the sea
 * colour, with "Polities", "Districts" and "African polities" on in the Layers panel. The "Districts"
 * row reads "15 districts on this date" from the sample groups. The design check hides the map of
 * the boards. Synthetic data throughout.
 */
export const MapDistrictsScreen = () => (
  <MapFrame
    credits={phone =>
      phone ? undefined : (
        <Credits
          collapsible
          onOpenAttributions={noop}
          showPolities
          sources={[]}
        />
      )
    }
    panel={<AreasPanel groups={DISTRICTS_GROUPS} />}
  />
);
