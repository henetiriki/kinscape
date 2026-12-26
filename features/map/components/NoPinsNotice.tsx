import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import { NoticeCard } from '@ks/app/components/feedback/NoticeCard';
import { yearOf } from '@ks/lib/domain/map/map-date.mts';

type Action = { label: string; onClick: () => void };

/**
 * The notice for a Map date on which no Pin shows (`design/topics/feedback.md`). "Jump to" sets the
 * `nearest` day on which a kept Pin shows; it is absent when none does. "Clear filters" shows while a
 * filter is active.
 */
export const NoPinsNotice = ({
  filtered,
  mapDay,
  nearest,
  onClear,
  onClose,
  onJump,
  phone,
}: {
  /** Whether a filter is active. */
  filtered: boolean;
  mapDay: Day;
  /** The nearest day on which a kept Pin shows. */
  nearest: Day | undefined;
  onClear: () => void;
  onClose: () => void;
  onJump: (day: Day) => void;
  phone: boolean;
}) => {
  const actions: Action[] = [
    ...(nearest === undefined
      ? []
      : [
          {
            label: `Jump to ${yearOf(nearest)}`,
            onClick: () => onJump(nearest),
          },
        ]),
    ...(filtered ? [{ label: 'Clear filters', onClick: onClear }] : []),
  ];

  return (
    <NoticeCard
      actions={actions.length === 0 ? undefined : (actions as [Action])}
      icon='place'
      onClose={onClose}
      phone={phone}
      title={`No pins in ${yearOf(mapDay)}`}>
      {`Nobody in your ${filtered ? 'filters' : 'tree'} is pinned to this date.`}
    </NoticeCard>
  );
};
