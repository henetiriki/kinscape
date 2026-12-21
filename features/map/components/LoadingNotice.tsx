import { NoticeCard } from '@ks/app/components/feedback/NoticeCard';

/** The title of the card, as the boards `Map` and `Map-phone-states` draw it. */
export const LOADING_TITLE = 'Loading the map';

/** The line of the card. The boards hold the same text. */
export const LOADING_LINE =
  'Every border loads once, up front, so the slider never has to wait.';

/** The card of the first load of the map, with a bar at `percent` (0 to 100). */
export const LoadingNotice = ({
  percent,
  phone,
}: {
  percent: number;
  phone: boolean;
}) => (
  <NoticeCard phone={phone} progress={percent} title={LOADING_TITLE}>
    {LOADING_LINE}
  </NoticeCard>
);
