import type { EventType } from '@ks/lib/ui/types';

import { Text } from '@ks/app/components/foundation/Text';
import { EventGlyph, eventLabel } from '@ks/lib/ui/EventGlyph';

/** The Event type of a Pin, as a glyph and an overline. `className` gives the colour. */
export const EventOverline = ({
  className,
  event,
}: {
  className: string;
  event: EventType;
}) => (
  <span className={className}>
    <EventGlyph event={event} />
    <Text variant='overline'>{eventLabel(event)}</Text>
  </span>
);
