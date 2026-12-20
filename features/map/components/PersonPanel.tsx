import type { KeyboardEvent } from 'react';

import type { PersonPanelView } from '@ks/features/map/types';
import type {
  ListedPin,
  PersonPins,
  UnmappedPin,
} from '@ks/lib/domain/pins/types';

import { Button } from '@ks/app/components/actions/Button';
import { dateLine } from '@ks/app/components/actions/dates';
import { DateText } from '@ks/app/components/actions/DateText';
import { IconButton } from '@ks/app/components/actions/IconButton';
import { Alert } from '@ks/app/components/feedback/Alert';
import { LoadingBar } from '@ks/app/components/feedback/LoadingBar';
import { Icon } from '@ks/app/components/foundation/Icon';
import { Text } from '@ks/app/components/foundation/Text';
import { Sheet } from '@ks/app/components/overlays/Sheet';
import { isFreeEscape } from '@ks/app/components/overlays/useDismiss';
import { PinRow } from '@ks/features/map/components/PinRow';
import { offMapReasonOf } from '@ks/lib/domain/pins/off-map.mts';

import styles from '@ks/features/map/components/PersonPanel.module.css';

type LoadedView = Extract<PersonPanelView, { state: 'loaded' }>;

/** A row of the list: a Pin with a Place, own or inferred, or an Unmapped pin (PIN-10). */
type RowPin = ListedPin | UnmappedPin;

/**
 * The Pin rows of one Person, in the order given (EXP-05). Each row gets its reason from
 * `offMapReasonOf`, with `years` as the Event window of the map. The phone sheet shows the same list.
 */
export const PinList = ({
  onEdit,
  onSelect,
  pins,
  unmapped,
  years,
}: {
  onEdit?: (pin: RowPin) => void;
  onSelect: (pin: RowPin) => void;
  pins: ListedPin[];
  unmapped: UnmappedPin[];
  years: number;
}) =>
  [...pins, ...unmapped].map(pin => (
    <PinRow
      giver={
        'inferredFrom' in pin && pin.inferredFrom
          ? pins.find(({ id }) => id === pin.inferredFrom)
          : undefined
      }
      key={pin.id}
      onEdit={onEdit}
      onSelect={onSelect}
      pin={pin}
      reason={offMapReasonOf(pin, years)}
    />
  ));

/** Whether a loaded view has a row. */
const hasRows = (view: PersonPanelView): view is LoadedView =>
  view.state === 'loaded' &&
  (view.pins.pins.length > 0 || view.pins.unmapped.length > 0);

const fullName = ({ givenNames, surname }: PersonPins['person']) =>
  `${givenNames} ${surname}`.trim();

/** The name for the header: the Person's, or the `name` that the caller gave. None if unknown. */
const headName = (view: PersonPanelView) => {
  if (view.state === 'loaded') return fullName(view.pins.person);

  return view.state === 'unknown' ? undefined : view.name;
};

/** The line for an id that is not in the Tree. */
const Unknown = () => (
  <Text as='p' variant='body'>
    This person isn&apos;t in the tree.
  </Text>
);

/** The header: the name and the life dates, a bar or no name, and Close at the right. */
const Head = ({
  onClose,
  view,
}: {
  onClose: () => void;
  view: PersonPanelView;
}) => {
  const name = headName(view);

  return (
    <div className={styles.head}>
      <div className={styles.titles}>
        {view.state === 'unknown' && <Unknown />}
        {name && (
          <Text as='h3' variant='h3'>
            {name}
          </Text>
        )}
        {!name && view.state === 'loading' && <LoadingBar width='m' />}
        {view.state === 'loaded' && <DateText dates={view.pins.person} />}
      </div>
      <span className={styles.close}>
        <IconButton label='Close' onClick={onClose}>
          <Icon name='close' size='m' />
        </IconButton>
      </span>
    </div>
  );
};

/** The body of the loading, failed and no-pins states. */
const StateBody = ({
  sheet = false,
  view,
}: {
  /** The sheet puts the unknown line in the body, as it has no head line for it. */
  sheet?: boolean;
  view: PersonPanelView;
}) => {
  if (view.state === 'loading') {
    return (
      <div aria-busy='true' className={styles.state} data-state='loading'>
        <LoadingBar width='l' />
        <LoadingBar width='l' />
        <LoadingBar width='l' />
      </div>
    );
  }

  if (view.state === 'failed') {
    return (
      <div className={styles.state} data-state='failed'>
        <Alert title="Couldn't load the pins" tone='error'>
          The pins didn&apos;t load.
        </Alert>
        <div className={styles.actions}>
          <Button onClick={view.onRetry} variant='secondary'>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (view.state === 'unknown') return sheet ? <Unknown /> : null;

  return (
    <div className={styles.state}>
      <Text as='p' variant='body'>
        {`${fullName(view.pins.person)} has no pins yet.`}
      </Text>
    </div>
  );
};

/**
 * The modal sheet of a phone for one Person (EXP-05, NFR-05): the same rows as the panel, with no
 * "Edit". The title is the name, or "Person" while there is none. The subtitle is the life dates.
 * The caller keeps the sheet mounted, so `Modal` returns the focus when `open` turns false.
 */
export const PersonSheet = ({
  onClose,
  onSelect,
  open,
  view,
  years,
}: {
  onClose: () => void;
  onSelect: (pin: RowPin) => void;
  open: boolean;
  view: PersonPanelView;
  years: number;
}) => (
  <Sheet
    onClose={onClose}
    open={open}
    subtitle={view.state === 'loaded' ? dateLine(view.pins.person) : undefined}
    title={headName(view) || 'Person'}>
    {hasRows(view) ? (
      <PinList
        onSelect={onSelect}
        pins={view.pins.pins}
        unmapped={view.pins.unmapped}
        years={years}
      />
    ) : (
      <StateBody sheet view={view} />
    )}
  </Sheet>
);

/**
 * The left panel of the map for one Person: the name, the life dates and Close, over the list of
 * Pins that scrolls (EXP-05). `view` sets the state: loading, failed, loaded or unknown. In each
 * state, Esc with the focus in the panel calls `onClose`. The panel keeps the Esc from the
 * document, so an open Pin popup stays open.
 */
export const PersonPanel = ({
  onClose,
  onEdit,
  onSelect,
  view,
  years,
}: {
  onClose: () => void;
  onEdit?: (pin: RowPin) => void;
  onSelect: (pin: RowPin) => void;
  view: PersonPanelView;
  years: number;
}) => {
  const closeOnEscape = (event: KeyboardEvent) => {
    if (!isFreeEscape(event.nativeEvent)) return;

    event.preventDefault();
    onClose();
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Esc inside the panel closes it; the panel itself is not a tab stop
    <aside
      aria-label='Person panel'
      className={styles.panel}
      data-state={view.state}
      onKeyDown={closeOnEscape}>
      <Head onClose={onClose} view={view} />
      {hasRows(view) ? (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a keyboard user scrolls a list that has no button, such as one with only rows that carry a reason
        <div className={styles.body} data-density='dense' tabIndex={0}>
          <PinList
            onEdit={onEdit}
            onSelect={onSelect}
            pins={view.pins.pins}
            unmapped={view.pins.unmapped}
            years={years}
          />
        </div>
      ) : (
        <StateBody view={view} />
      )}
    </aside>
  );
};
