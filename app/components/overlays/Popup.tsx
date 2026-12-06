'use client';

import type { ReactNode } from 'react';

import { useId } from 'react';

import type { ChainLevel, PopupPin } from '@ks/app/components/overlays/types';

import { Button } from '@ks/app/components/actions/Button';
import { TextLink } from '@ks/app/components/actions/TextLink';
import { Icon } from '@ks/app/components/foundation/Icon';
import { Text } from '@ks/app/components/foundation/Text';
import { PlacedAt } from '@ks/app/components/overlays/PlacedAt';
import { EventGlyph } from '@ks/lib/ui/EventGlyph';

import styles from '@ks/app/components/overlays/Popup.module.css';

/** What Copy chain copies: a line per level, smallest first, as `Colony: Cape Colony (Was … until 1880)`. */
export const chainText = (chain: ChainLevel[]) =>
  chain
    .map(({ detail, level, name }) => {
      const suffix = detail ? ` (${detail})` : '';

      return `${level}: ${name}${suffix}`;
    })
    .join('\n');

type PopupArgs = {
  chain: ChainLevel[];
  coordinates: string;
  /** A floating popup on a desktop; a sheet region on a phone. */
  form: 'floating' | 'sheet';
  /** Called by Close and by Esc inside the popup. */
  onClose?: () => void;
  /** Called with whether the chain reached the clipboard; the caller shows the Toast. */
  onCopied?: (ok: boolean) => void;
  pins: PopupPin[];
  place: string;
  year: number;
};

const Pins = ({ pins }: { pins: PopupPin[] }) => (
  <>
    {pins.map(({ date, event, href, id, people, title }) => (
      <div className={styles.pin} key={id}>
        <EventGlyph event={event} />
        <span className={styles.pinText}>
          <span className={styles.pinTitle}>
            {href ? <TextLink href={href}>{title}</TextLink> : title}
          </span>
          <Text variant='small'>{people}</Text>
        </span>
        <Text variant='monoCaption'>{date}</Text>
      </div>
    ))}
  </>
);

const Header = ({
  coordinates,
  overlineId,
  place,
  year,
}: { overlineId: string } & Pick<
  PopupArgs,
  'coordinates' | 'place' | 'year'
>) => (
  <div className={styles.header}>
    <Text id={overlineId} variant='overline'>
      On this spot in {year}
    </Text>
    <div className={styles.place}>
      <Text as='h3' variant='h3'>
        {place}
      </Text>
      <Text variant='monoCaption'>{coordinates}</Text>
    </div>
  </div>
);

const Chain = ({ chain }: { chain: ChainLevel[] }) => (
  <ol className={styles.chain}>
    {chain.map(({ detail, level, name }) => (
      <li key={level}>
        <Text variant='overline'>{level}</Text>
        <span className={styles.name}>
          <span className={styles.value}>{name}</span>
          {detail && <Text variant='small'>{detail}</Text>}
        </span>
      </li>
    ))}
  </ol>
);

const Sheet = ({
  children,
  overlineId,
  pins,
}: {
  children: ReactNode;
  overlineId: string;
  pins: PopupPin[];
}) => (
  <section aria-labelledby={overlineId} className={styles.sheet}>
    <span aria-hidden='true' className={styles.handle} data-testid='handle' />
    {children}
    <Pins pins={pins} />
    <Text variant='small'>
      Look-up only on a phone. Add people and pins on a tablet or computer.
    </Text>
  </section>
);

const Inset = ({ pins }: { pins: PopupPin[] }) =>
  pins.length > 0 && (
    <div className={styles.inset}>
      <Text variant='overline'>
        {pins.length} {pins.length === 1 ? 'pin' : 'pins'} here
      </Text>
      <Pins pins={pins} />
    </div>
  );

const copyChain =
  (chain: ChainLevel[], onCopied?: (ok: boolean) => void) => async () => {
    try {
      await navigator.clipboard.writeText(chainText(chain));
      onCopied?.(true);
    } catch {
      onCopied?.(false);
    }
  };

/** "What was this spot part of on the map date?": the Jurisdiction chain and the pins there. */
export const Popup = ({
  chain,
  coordinates,
  form,
  onClose,
  onCopied,
  pins,
  place,
  year,
}: PopupArgs) => {
  const overlineId = useId();
  const copy = copyChain(chain, onCopied);

  const header = (
    <Header
      coordinates={coordinates}
      overlineId={overlineId}
      place={place}
      year={year}
    />
  );

  const list = <Chain chain={chain} />;

  if (form !== 'floating') {
    return (
      <Sheet overlineId={overlineId} pins={pins}>
        {header}
        {list}
      </Sheet>
    );
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc inside the popup closes it; the popup itself is not a tab stop
    <div
      aria-label='Jurisdiction at this point'
      className={styles.popup}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          onClose?.();
        }
      }}
      role='dialog'>
      <div className={styles.top}>
        {header}
        <button
          aria-label='Close'
          className={styles.close}
          onClick={onClose}
          type='button'>
          <Icon name='close' size='s' />
        </button>
      </div>
      {list}
      <Inset pins={pins} />
      <Button icon='copy' onClick={copy} size='xs'>
        Copy chain
      </Button>
    </div>
  );
};

/**
 * The floating Popup at a map point, in pixels from the corner of the overlay area:
 * left of the point, with its pointer on the right edge.
 */
export const PlacedPopup = ({
  x,
  y,
  ...rest
}: { x: number; y: number } & Omit<Parameters<typeof Popup>[0], 'form'>) => (
  <PlacedAt gap='popup-gap' x={x} y={y}>
    <Popup {...rest} form='floating' />
    <PopupPointer className={styles.placedPointer} />
  </PlacedAt>
);

/** Decoration, never read: a square turned 45°. The caller sets `bottom` and `left` on `className`. */
export const PopupPointer = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={className ? `${styles.pointer} ${className}` : styles.pointer}
    data-testid='pointer'
  />
);
