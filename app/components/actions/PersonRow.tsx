import type { ComponentProps, ReactNode } from 'react';

import type { PersonDates } from '@ks/app/components/actions/types';
import type { ControlState } from '@ks/app/components/foundation/types';

import { ArrowLink } from '@ks/app/components/actions/ArrowLink';
import { personNote } from '@ks/app/components/actions/dates';
import { DateText } from '@ks/app/components/actions/DateText';
import { TextLink } from '@ks/app/components/actions/TextLink';
import { KitLink } from '@ks/app/components/foundation/link';
import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/actions/PersonRow.module.css';

const SideLink = ({
  children,
  href,
  owner,
}: {
  children: string;
  href: string;
  owner: string;
}) => (
  <TextLink href={href}>
    {children}
    <span className={styles.hidden}>, {owner}</span>
  </TextLink>
);

const PhoneRow = ({
  dates,
  name,
  note,
  owner,
  pinsHref,
}: {
  dates: ReactNode;
  name: ReactNode;
  note: ReactNode;
  owner: string;
  pinsHref?: string;
}) => {
  const body = (
    <>
      {name}
      <span className={styles.line}>
        {dates}
        {note}
      </span>
    </>
  );

  if (!pinsHref) return <div className={styles.phone}>{body}</div>;

  return (
    <div className={styles.phone} data-pins=''>
      <div className={styles.phoneText}>{body}</div>
      <SideLink href={pinsHref} owner={owner}>
        Pins
      </SideLink>
    </div>
  );
};

const WithLink = ({
  children,
  owner,
  pinsHref,
  relationshipsHref,
}: {
  children: ReactNode;
  owner: string;
  pinsHref?: string;
  relationshipsHref?: string;
}) =>
  relationshipsHref || pinsHref ? (
    <div className={styles.withLink}>
      {children}
      {relationshipsHref && (
        <SideLink href={relationshipsHref} owner={owner}>
          Relationships
        </SideLink>
      )}
      {pinsHref && (
        <SideLink href={pinsHref} owner={owner}>
          Pins
        </SideLink>
      )}
    </div>
  ) : (
    children
  );

const EditLink = ({
  children,
  dates,
  state,
  ...rest
}: {
  children: ReactNode;
  dates: ReactNode;
  href: string;
  state?: ControlState;
} & Omit<ComponentProps<'a'>, 'children' | 'className' | 'href'>) => (
  <KitLink className={styles.row} data-state={state} {...rest}>
    <span className={styles.name}>{children}</span>
    {dates}
    <ArrowLink>Edit</ArrowLink>
  </KitLink>
);

/**
 * One row of the people list, and one link to edit the Person. The page gives each date as short
 * text and as a reading (see `PersonDates`). With `relationshipsHref` or `pinsHref` the row also
 * has a "Relationships" link, a "Pins" link, or both, so it is a `div` with up to three links.
 * With `form='phone'` the row is a `div` with no edit link: the name, then the line of dates and
 * the note. With `pinsHref` it also has a "Pins" link at its end.
 */
export const PersonRow = ({
  born,
  bornReading,
  deceased,
  died,
  diedReading,
  form,
  givenNames,
  href,
  maidenName,
  matchedVariant,
  pinsHref,
  relationshipsHref,
  state,
  surname,
  ...rest
}: {
  /** `phone`: a row with no edit link. */
  form?: 'phone';
  givenNames: string;
  href: string;
  maidenName?: string;
  /** A spelling variant that matched the filter when the name did not. */
  matchedVariant?: string;
  /** Adds a "Pins" link: after "Relationships" on a desktop, at the end of the row on a phone. */
  pinsHref?: string;
  /** Adds a "Relationships" link beside the edit link. */
  relationshipsHref?: string;
  state?: ControlState;
  surname: string;
} & Omit<ComponentProps<'a'>, 'children' | 'className' | 'href'> &
  PersonDates) => {
  const note = personNote(maidenName, matchedVariant);
  const dates = (
    <DateText dates={{ born, bornReading, deceased, died, diedReading }} />
  );
  const owner = `${surname}, ${givenNames}`;
  const name = (
    <Text as='span' variant='title'>
      {owner}
    </Text>
  );
  const noteLine = note && <Text variant='small'>{note}</Text>;

  if (form === 'phone') {
    return <PhoneRow {...{ dates, name, owner, pinsHref }} note={noteLine} />;
  }

  return (
    <WithLink
      owner={owner}
      pinsHref={pinsHref}
      relationshipsHref={relationshipsHref}>
      <EditLink dates={dates} href={href} state={state} {...rest}>
        {name}
        {noteLine}
      </EditLink>
    </WithLink>
  );
};
