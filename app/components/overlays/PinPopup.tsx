'use client';

import type { KeyboardEvent, ReactNode } from 'react';

import type {
  PinPlace,
  PinPopupState,
} from '@ks/app/components/overlays/types';
import type { EventType } from '@ks/lib/ui/types';

import { Button } from '@ks/app/components/actions/Button';
import { IconButton } from '@ks/app/components/actions/IconButton';
import { TextLink } from '@ks/app/components/actions/TextLink';
import { Alert } from '@ks/app/components/feedback/Alert';
import { LoadingBar } from '@ks/app/components/feedback/LoadingBar';
import { Icon } from '@ks/app/components/foundation/Icon';
import { Text } from '@ks/app/components/foundation/Text';
import { PlacedAt } from '@ks/app/components/overlays/PlacedAt';
import { PopupPointer } from '@ks/app/components/overlays/Popup';
import { EventGlyph, eventLabel, fanPinName } from '@ks/lib/ui/EventGlyph';

import styles from '@ks/app/components/overlays/PinPopup.module.css';

type PinPopupArgs = {
  /** The address as recorded; the loaded state shows it, and an empty one reads as no address. */
  address?: string;
  /** The jurisdiction rows, after the address box in each form. The failed state draws none. */
  chain?: ReactNode;
  /** The Event type of the Pin. */
  event: EventType;
  /** A floating popup on a desktop; a sheet region on a phone; `inline` fills the details of the date sheet. */
  form?: 'floating' | 'inline' | 'sheet';
  /**
   * The Place is inferred from another Pin (PIN-10): the loaded state draws "Place inferred from
   * {from}" in place of the Place line, and no chain. `onGive` adds "Give a place" to the floating popup.
   * With no `from` (the Pins do not hold the Pin that gave the Place), the popup draws no line.
   */
  inferred?: { from?: string; onGive?: () => void };
  /** The Person's name; the loaded state shows it. */
  name?: string;
  /** "Add a pin here" in the floating popup calls it. */
  onAddHere?: () => void;
  /** Called by Close and by Esc inside the floating popup. */
  onClose?: () => void;
  /** "Edit" in the floating popup calls it. */
  onEdit?: () => void;
  /** The name in the floating and inline forms is a link that calls it: the Person panel or sheet opens (EXP-05). */
  onName?: () => void;
  /** Called by "Try again" in the failed state. */
  onRetry?: () => void;
  /** The Place line, between the dates and the address box. Only the loaded state draws it. */
  place?: PinPlace;
  /** The reading of the date, such as "From 1890 to 1905". */
  reading: string;
  /** The date as recorded, such as "FROM 1890 TO 1905". */
  recorded: string;
  /** Loading and failed show the event type and both date lines only. */
  state: PinPopupState;
};

/** The top row of a popup: its header column and Close, 8px up and right. `ClickPopup` shares it. */
export const PopupTop = ({
  children,
  onClose,
}: { children: ReactNode } & Pick<PinPopupArgs, 'onClose'>) => (
  <div className={styles.top}>
    <div className={styles.header}>{children}</div>
    <span className={styles.close}>
      <IconButton label='Close' onClick={onClose}>
        <Icon name='close' size='m' />
      </IconButton>
    </span>
  </div>
);

const Top = ({
  event,
  loaded,
  loading,
  name,
  onClose,
  onName,
}: {
  loaded: boolean;
  loading: boolean;
} & Pick<PinPopupArgs, 'event' | 'name' | 'onClose' | 'onName'>) => (
  <PopupTop onClose={onClose}>
    <span className={styles.event}>
      <EventGlyph event={event} />
      <Text variant='overline'>{eventLabel(event)}</Text>
    </span>
    {loaded && (
      <Text as='h3' variant='h3'>
        {onName ? <TextLink onClick={onName}>{name}</TextLink> : name}
      </Text>
    )}
    {loading && <LoadingBar width='m' />}
  </PopupTop>
);

const Dates = ({
  reading,
  recorded,
}: Pick<PinPopupArgs, 'reading' | 'recorded'>) => (
  <div className={styles.dates}>
    <Text variant='title'>{reading}</Text>
    <Text variant='monoCaption'>{recorded}</Text>
  </div>
);

const PlaceLine = ({ place }: { place?: PinPlace }) => {
  const { name, onOpen, span } = place ?? {};

  if (!name && !onOpen) {
    return null;
  }

  const label = name || 'Name this place';

  return (
    <div className={styles.place}>
      {onOpen ? (
        <TextLink onClick={onOpen}>{label}</TextLink>
      ) : (
        <Text variant='body'>{label}</Text>
      )}
      {name && span && <Text variant='small'>{span}</Text>}
    </div>
  );
};

const Body = ({ address, state }: Pick<PinPopupArgs, 'address' | 'state'>) =>
  state === 'failed' ? (
    <Alert title="Couldn't load this Pin" tone='error'>
      The details didn&apos;t load.
    </Alert>
  ) : (
    <div className={styles.address}>
      <Text variant='overline'>Address as recorded</Text>
      {state === 'loading' ? (
        <LoadingBar width='l' />
      ) : (
        <Text variant='body'>{address || 'No address recorded'}</Text>
      )}
    </div>
  );

const Actions = ({
  floating,
  inferred,
  loaded,
  onAddHere,
  onEdit,
  onRetry,
  state,
}: {
  floating: boolean;
  /** A Pin with an inferred Place has no "Add a pin here" and no "Edit" (the link is in the line). */
  inferred: boolean;
  loaded: boolean;
} & Pick<PinPopupArgs, 'onAddHere' | 'onEdit' | 'onRetry' | 'state'>) => {
  if (state === 'failed') {
    return (
      <div className={styles.actions}>
        <Button onClick={onRetry} variant='secondary'>
          Try again
        </Button>
      </div>
    );
  }

  return (
    floating &&
    !inferred && (
      <div className={styles.actions}>
        <Button disabled={!loaded} onClick={onAddHere} variant='primary'>
          Add a pin here
        </Button>
        <Button disabled={!loaded} onClick={onEdit} variant='secondary'>
          Edit
        </Button>
      </div>
    )
  );
};

/** Closes a popup on an Esc that starts inside it. */
export const escCloses =
  (onClose?: () => void) => (press: KeyboardEvent<HTMLElement>) => {
    if (press.key === 'Escape') onClose?.();
  };

/** The frame of a floating popup: the surface, the pointer and Esc. `ClickPopup` shares it. */
export const Floating = ({
  children,
  label,
  loading = false,
  onClose,
  pointer = 'right',
}: {
  children: ReactNode;
  /** The dialog name. */
  label: string;
  loading?: boolean;
  /** The edge of the pointer: the popup on the left of its point has it on the right edge. `none` leaves the pointer to `PlacedAt`. */
  pointer?: 'left' | 'none' | 'right';
} & Pick<PinPopupArgs, 'onClose'>) => (
  // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc inside the popup closes it; the popup itself is not a tab stop
  <div
    aria-busy={loading || undefined}
    aria-label={label}
    className={styles.popup}
    data-pointer={pointer}
    onKeyDown={escCloses(onClose)}
    role='dialog'>
    {pointer !== 'none' && <PopupPointer className={styles.pointer} />}
    {children}
  </div>
);

/** The note of a phone sheet. `foot` pushes it to the end of the date sheet. */
export const PhoneNote = ({ foot = false }: { foot?: boolean }) => (
  <p className={styles.note} data-place={foot ? 'foot' : undefined}>
    Look-up only on a phone. Add people and pins on a tablet or computer.
  </p>
);

// Inside the date sheet the sheet's own handle and surface are there already, and the note sits at the foot of the sheet.
const Docked = ({
  children,
  form,
  loaded,
  state,
}: {
  children: ReactNode;
  loaded: boolean;
} & Pick<PinPopupArgs, 'form' | 'state'>) =>
  form === 'inline' ? (
    <>
      <div
        aria-busy={state === 'loading' || undefined}
        aria-label='Pin details'
        className={styles.inline}
        role='group'>
        {children}
      </div>
      {loaded && <PhoneNote foot />}
    </>
  ) : (
    <section
      aria-busy={state === 'loading' || undefined}
      aria-label={`Pin details, ${state}`}
      className={styles.sheet}>
      <span aria-hidden='true' className={styles.handle} data-testid='handle' />
      {children}
      {loaded && <PhoneNote />}
    </section>
  );

/** The line of a Pin with an inferred Place (PIN-10): where the Place comes from, and on a desktop "Give a place". */
const InferredLine = ({
  event,
  floating,
  inferred,
  reading,
}: {
  floating: boolean;
} & Pick<PinPopupArgs, 'event' | 'reading'> &
  Required<Pick<PinPopupArgs, 'inferred'>>) => (
  <div className={styles.place}>
    {inferred.from !== undefined && (
      <Text variant='body'>Place inferred from {inferred.from}</Text>
    )}
    {floating && inferred.onGive && (
      <TextLink
        aria-label={`Give a place, ${fanPinName({ event, reading })}`}
        onClick={inferred.onGive}>
        Give a place
      </TextLink>
    )}
  </div>
);

const Details = ({
  address,
  chain,
  event,
  floating,
  inferred,
  place,
  reading,
  recorded,
  state,
}: { floating: boolean } & Pick<
  PinPopupArgs,
  | 'address'
  | 'chain'
  | 'event'
  | 'inferred'
  | 'place'
  | 'reading'
  | 'recorded'
  | 'state'
>) => (
  <>
    <Dates reading={reading} recorded={recorded} />
    {state === 'loaded' &&
      (inferred ? (
        <InferredLine
          event={event}
          floating={floating}
          inferred={inferred}
          reading={reading}
        />
      ) : (
        <PlaceLine place={place} />
      ))}
    <Body address={address} state={state} />
    {state !== 'failed' && !inferred && chain}
  </>
);

/** The popup of a Pin (PIN-02): the Person, the event type, both date lines and the address. */
export const PinPopup = ({
  event,
  form = 'floating',
  name,
  onAddHere,
  onClose,
  onEdit,
  onName,
  onRetry,
  state,
  ...content
}: PinPopupArgs) => {
  const loaded = state === 'loaded';
  const loading = state === 'loading';
  const floating = form === 'floating';

  const top = (
    <Top
      event={event}
      loaded={loaded}
      loading={loading}
      name={name}
      onClose={onClose}
      onName={form === 'sheet' ? undefined : onName}
    />
  );
  const details = (
    <Details {...content} event={event} floating={floating} state={state} />
  );
  const actions = (
    <Actions
      floating={floating}
      inferred={content.inferred !== undefined}
      loaded={loaded}
      onAddHere={onAddHere}
      onEdit={onEdit}
      onRetry={onRetry}
      state={state}
    />
  );

  if (!floating) {
    return (
      <Docked form={form} loaded={loaded} state={state}>
        {top}
        {details}
        {actions}
      </Docked>
    );
  }

  return (
    <Floating label='Pin details' loading={loading} onClose={onClose}>
      {top}
      {details}
      {actions}
    </Floating>
  );
};

/** The floating popup at a map point, in pixels from the corner of the overlay area. */
export const PlacedPinPopup = ({
  x,
  y,
  ...rest
}: { x: number; y: number } & Omit<PinPopupArgs, 'form'>) => (
  <PlacedAt gap='pin-popup-gap' x={x} y={y}>
    <PinPopup {...rest} form='floating' />
  </PlacedAt>
);
