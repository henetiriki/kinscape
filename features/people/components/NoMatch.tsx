import type { ReactNode } from 'react';

import { NoticeCard } from '@ks/app/components/feedback/NoticeCard';

/** The notice of a filter that matches no Person. `children` says what to do next. */
export const NoMatch = ({
  children,
  className,
  query,
  setQuery,
}: {
  children: ReactNode;
  className: string;
  query: string;
  setQuery: (query: string) => void;
}) => (
  <div className={className}>
    <NoticeCard
      actions={[{ label: 'Clear the filter', onClick: () => setQuery('') }]}
      icon='search'
      title={`No one matches “${query.trim()}”`}>
      {children}
    </NoticeCard>
  </div>
);
