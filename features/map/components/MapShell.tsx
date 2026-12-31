'use client';

import type {
  ComponentProps,
  Dispatch,
  FocusEvent,
  MouseEvent,
  ReactNode,
  RefObject,
  SetStateAction,
} from 'react';

import { useEffect, useMemo, useRef, useState } from 'react';

import type { Tab } from '@ks/app/components/actions/types';
import type { ClickPoint } from '@ks/app/components/overlays/types';
import type { panelTab } from '@ks/features/map/components/MapPanel';
import type {
  ClickProp,
  FilterPeople,
  Layer,
  LayerId,
  MapHandle,
  OpenPin,
  Padding,
  Search,
  SearchFieldProps,
  SearchMap,
  SearchMove,
  ShellMap,
  ZoomLimits,
} from '@ks/features/map/types';
import type { Source } from '@ks/lib/domain/boundaries/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { PinFilters } from '@ks/lib/domain/pins/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { NoticeCard } from '@ks/app/components/feedback/NoticeCard';
import { usePhone } from '@ks/app/components/foundation/usePhone';
import { MapLayout } from '@ks/app/components/layout/MapLayout';
import { Sheet } from '@ks/app/components/overlays/Sheet';
import { isFreeEscape } from '@ks/app/components/overlays/useDismiss';
import {
  AccountMenu,
  accountSlots,
} from '@ks/features/map/components/AccountMenu';
import { Credits } from '@ks/features/map/components/Credits';
import { DateDock } from '@ks/features/map/components/DateDock';
import { EventWindowField } from '@ks/features/map/components/EventWindowField';
import { LayersBody } from '@ks/features/map/components/LayersBody';
import { LayersButton } from '@ks/features/map/components/LayersButton';
import { Legend } from '@ks/features/map/components/Legend';
import { LoadingNotice } from '@ks/features/map/components/LoadingNotice';
import { MapPanel, PANEL_LABEL } from '@ks/features/map/components/MapPanel';
import { MapSheet } from '@ks/features/map/components/MapSheet';
import { MapView } from '@ks/features/map/components/MapView';
import { NoPinsNotice } from '@ks/features/map/components/NoPinsNotice';
import { Panel } from '@ks/features/map/components/Panel';
import { PERSON_PANEL_LABEL } from '@ks/features/map/components/PersonPanel';
import { PointDetails } from '@ks/features/map/components/PointDetails';
import { SearchBar } from '@ks/features/map/components/SearchBar';
import { SourcesDialog } from '@ks/features/map/components/SourcesDialog';
import { useChain } from '@ks/features/map/components/useChain';
import { useDockHeight } from '@ks/features/map/components/useDockHeight';
import { useErrorToast } from '@ks/features/map/components/useErrorToast';
import { useFirstLoad } from '@ks/features/map/components/useFirstLoad';
import { useFreeArea } from '@ks/features/map/components/useFreeArea';
import { ZoomControls } from '@ks/features/map/components/ZoomControls';
import { areaLayer } from '@ks/features/map/layers/areas';
import { DISTRICT_ROW } from '@ks/features/map/layers/districts';
import { PINS_LAYER_ID } from '@ks/features/map/layers/pins';
import { POLITIES_SOURCE, polityLayer } from '@ks/features/map/layers/polities';
import { contestedCount } from '@ks/lib/domain/map/contested.mts';
import { borderDates, nearestBorders } from '@ks/lib/domain/map/coverage.mts';
import { todayDay } from '@ks/lib/domain/map/map-date.mts';
import { activeFields, NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';
import { isCurrentOn, merge } from '@ks/lib/domain/validity/validity.mts';
import { LEGEND_ROWS } from '@ks/lib/ui/legend.mts';

import styles from '@ks/features/map/components/MapShell.module.css';

/** The panel has one tab until the Filters tab arrives. */
const LAYERS_BODY_ID = 'layers-panel-body';
const LAYERS_TABS: Tab[] = [
  { controls: LAYERS_BODY_ID, label: 'Layers', value: 'layers' },
];

type PinProp = {
  open: OpenPin;
  /** True when the popup closes itself on an Esc inside it, so the shell skips the page Esc. */
  ownEscape?: boolean;
  /**
   * `popup` draws the popup on the Map date `day`. On a desktop it floats at the `place` of the Pin.
   * On a phone it is `inline` in the date sheet.
   * The inline call gives `fold`. The X of the popup calls it to fold the sheet.
   * Esc, a hidden Pin and a search pick leave the sheet as it is.
   */
  popup: (
    form: 'floating' | 'inline',
    day: Day,
    place?: { x: number; y: number },
    fold?: () => void
  ) => ReactNode;
  /** The days on which the map shows the Pin; the popup closes when the Map date leaves them. */
  shown: Validity;
};

/**
 * A pick that moves the map: the Pins row turns on (D14) and the Map date changes. The camera
 * moves after these commit, so a popup that opens when the move ends finds the new Map date.
 */
const useSearchMove = ({
  map,
  setMapDay,
  setVisible,
}: {
  map: RefObject<MapHandle | null>;
  setMapDay: (day: Day) => void;
  setVisible: Dispatch<SetStateAction<Partial<Record<LayerId, boolean>>>>;
}) => {
  const [move, setMove] = useState<SearchMove>();

  useEffect(() => {
    if (move?.position)
      map.current?.centreOn(move.position, move.onEnd, move.zoom);
  }, [map, move]);

  return (next: SearchMove) => {
    setVisible(current => ({ ...current, [PINS_LAYER_ID]: true }));

    if (next.day !== undefined) setMapDay(next.day);

    setMove(next);
  };
};

/** The panels and the sheet of the shell: what is open, and the selected tab. */
const usePanels = () => {
  const [showSources, setShowSources] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  // The selected tab of the desktop panel and the phone sheet. The shell stays mounted while a panel
  // replaces the tabs or the sheet closes, so each return shows the last tab (M3.4.6 D4).
  const [sheetTab, setSheetTab] =
    useState<ReturnType<typeof panelTab>>('layers');
  // Counts each close of a panel that has `afterClose`; each count moves the focus to the tab.
  const [closes, setCloses] = useState(0);

  return {
    closes,
    setCloses,
    setSheetExpanded,
    setSheetTab,
    setShowLayers,
    setShowSources,
    sheetExpanded,
    sheetTab,
    showLayers,
    showSources,
  };
};

const useNotices = () => {
  // Which notice cards the user closed. React state only: a reload or a new shell shows them again.
  const [closed, setClosed] = useState({ borders: false, pins: false });
  // Counts each close of a notice card; each count moves the focus to the Map date.
  const [dateFocus, setDateFocus] = useState(0);
  const closeNotice = (key: keyof typeof closed) => {
    setClosed(current => ({ ...current, [key]: true }));
    setDateFocus(count => count + 1);
  };

  return { closed, closeNotice, dateFocus };
};

const useShellState = (layers: Layer[]) => {
  // The Map date starts on today, which is also the last date.
  const [lastDay] = useState(todayDay);
  const [mapDay, setMapDay] = useState(lastDay);
  const [visible, setVisible] = useState<Partial<Record<LayerId, boolean>>>(
    () => Object.fromEntries(layers.map(layer => [layer.id, !layer.startsOff]))
  );
  const map = useRef<MapHandle>(null);
  const [limits, setLimits] = useState<ZoomLimits>({
    atMax: false,
    atMin: false,
  });

  // The pixel point of the open Pin, or of the clicked point when no Pin is open; the popup follows it.
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  // The point of the last tap on empty map on a phone. The Map date sheet shows it.
  const [tapped, setTapped] = useState<ClickPoint | null>(null);
  const chain = useChain(mapDay);
  const firstLoad = useFirstLoad(chain.failed);
  const moveTo = useSearchMove({ map, setMapDay, setVisible });

  return {
    ...useNotices(),
    ...usePanels(),
    chain,
    firstLoad,
    lastDay,
    limits,
    map,
    mapDay,
    moveTo,
    point,
    setLimits,
    setMapDay,
    setPoint,
    setTapped,
    setVisible,
    tapped,
    visible,
  };
};

type ShellState = ReturnType<typeof useShellState>;

/**
 * Calls `focus` after each increase of `count` from zero. The effect runs after the commit, so the
 * target exists.
 */
const useFocusOnCount = (count: number, focus: () => void) => {
  useEffect(() => {
    if (count === 0) return;

    focus();
  }, [count, focus]);
};

/**
 * Focuses the Map date slider. If no slider shows (a phone with the sheet collapsed), it focuses
 * the enabled Back button of the Map date box. On 1 January 1652 Back is disabled, so it focuses
 * Forward.
 */
export const focusDate = () => {
  const box = '[aria-label="Map date"]';
  const target =
    document.querySelector<HTMLElement>(
      'input[type="range"][aria-label="Map date"]'
    ) ??
    document.querySelector<HTMLElement>(
      `${box} button[aria-label="Back"]:not(:disabled)`
    ) ??
    document.querySelector<HTMLElement>(`${box} button[aria-label="Forward"]`);

  target?.focus();
};

/**
 * Focuses the selected tab of the left panel, or Close of the Person panel if that shows in its
 * place (D11).
 */
export const focusPanel = () => {
  const panel = document.querySelector<HTMLElement>(
    `aside[aria-label="${PANEL_LABEL}"] [role="tab"][aria-selected="true"]`
  );

  (
    panel ??
    document.querySelector<HTMLElement>(
      `aside[aria-label="${PERSON_PANEL_LABEL}"] button[aria-label="Close"]`
    )
  )?.focus();
};

// A Pin that the Map date or the Pins row hides closes, and so does Esc.
const useClosePin = (
  pin: PinProp | undefined,
  { mapDay, visible }: Pick<ShellState, 'mapDay' | 'visible'>,
  onClosePin?: () => void
) => {
  const shown = pin !== undefined && !pin.ownEscape;
  const hidden =
    pin !== undefined &&
    (!isCurrentOn(pin.shown, mapDay) || visible[PINS_LAYER_ID] === false);

  useEffect(() => {
    if (hidden) onClosePin?.();
  }, [hidden, onClosePin]);

  useEffect(() => {
    if (!shown) return;

    const close = (event: KeyboardEvent) => {
      if (isFreeEscape(event)) onClosePin?.();
    };

    document.addEventListener('keydown', close);

    return () => document.removeEventListener('keydown', close);
  }, [onClosePin, shown]);
};

/**
 * On a phone the popup is in the date sheet, so a Pin that opens with a new id expands the sheet, as
 * a tap on a Pin does. A pick of the search and "Clear filters" open a Pin with no tap (D7). A Pin
 * that is open at the first render, and a close, leave the sheet as it is.
 */
const useSheetOnNewPin = (
  id: string | undefined,
  phone: boolean,
  setSheetExpanded: ShellState['setSheetExpanded']
) => {
  const last = useRef(id);

  useEffect(() => {
    if (phone && id !== undefined && id !== last.current) {
      setSheetExpanded(true);
    }

    last.current = id;
  }, [id, phone, setSheetExpanded]);
};

type DockArgs = {
  borders: (day: Day) => Day | undefined;
  /** The days of the contested areas; with none, the dock shows no note, no kept line and no span. */
  contested?: Validity[];
  credits: ReactNode;
  phone: boolean;
  pin?: PinProp;
  state: ShellState;
};

/** The credits line on a phone: the dock holds it above the Map date sheet, because `MapLayout` hides its `credits` slot there. */
export const PhoneCredits = ({ children }: { children: ReactNode }) => (
  <div className={styles.credits}>{children}</div>
);

/** The details of the Map date sheet on a phone: the open Pin, else the tapped point. */
const detailsOf = (pin: PinProp | undefined, state: ShellState) => {
  const fold = () => state.setSheetExpanded(false);

  if (pin) return pin.popup('inline', state.mapDay, undefined, fold);

  const { tapped } = state;

  // `undefined`, not `null`: `DateDock` draws its rule for any value but `undefined`.
  if (!tapped) return undefined;

  return (
    <PointDetails
      chain={state.chain.chainAt(tapped)}
      onClose={() => {
        state.setTapped(null);
        fold();
      }}
      point={tapped}
    />
  );
};

/**
 * The contested props of the dock. The slider spans join the areas that touch. A desktop also gets
 * the count on the Map date, which the client takes from the areas, so a new date sends no request.
 * A phone gets the spans only (the sheet shows no note).
 */
const contestedProps = (
  areas: undefined | Validity[],
  day: Day,
  phone: boolean
) => {
  if (!areas?.length) return {};

  const contestedDays = merge(areas);

  return phone
    ? { contestedDays }
    : { contestedCount: contestedCount(areas, day), contestedDays };
};

const Dock = ({ borders, contested, credits, phone, pin, state }: DockArgs) =>
  phone ? (
    <>
      <PhoneCredits>{credits}</PhoneCredits>
      <DateDock
        {...contestedProps(contested, state.mapDay, true)}
        day={state.mapDay}
        details={detailsOf(pin, state)}
        lastDay={state.lastDay}
        nearestBorders={borders}
        onChange={state.setMapDay}
        sheet={{
          expanded: state.sheetExpanded,
          onExpandedChange: state.setSheetExpanded,
        }}
      />
    </>
  ) : (
    <DateDock
      {...contestedProps(contested, state.mapDay, false)}
      day={state.mapDay}
      lastDay={state.lastDay}
      nearestBorders={borders}
      onChange={state.setMapDay}
    />
  );

const NoBordersNotice = ({
  mapDay,
  nearest,
  onClose,
  phone,
  setMapDay,
}: {
  mapDay: Day;
  nearest: Day;
  onClose: () => void;
  phone: boolean;
  setMapDay: (day: Day) => void;
}) => {
  const text = borderDates(mapDay, nearest);

  return (
    <NoticeCard
      actions={[
        { label: `Jump to ${text.nearest}`, onClick: () => setMapDay(nearest) },
      ]}
      icon='layers'
      onClose={onClose}
      phone={phone}
      title={`No borders are mapped for ${text.day} yet`}>
      {`The nearest borders are from ${text.nearest}.`}
    </NoticeCard>
  );
};

type NoticeArgs = Pick<PartArgs, 'phone' | 'props' | 'state'>;

/** The notice card for a Map date on which no Pin shows. The Pins row must be on, and `nearest` must exist (no Pin loaded, no notice). */
const pinsNoticeOf = ({
  phone,
  props: { filters },
  state: { closed, closeNotice, lastDay, mapDay, setMapDay, visible },
}: NoticeArgs) => {
  if (!filters?.nearest || visible[PINS_LAYER_ID] === false || closed.pins) {
    return undefined;
  }

  const nearest = filters.nearest(mapDay, lastDay);

  return nearest === mapDay ? undefined : (
    <NoPinsNotice
      filtered={activeFields(filters.value) > 0}
      mapDay={mapDay}
      nearest={nearest}
      onClear={() => filters.onChange(NO_FILTERS)}
      onClose={() => closeNotice('pins')}
      onJump={setMapDay}
      phone={phone}
    />
  );
};

/** The notice card that shows, or nothing. The loading card wins, then the borders notice, then the Pins notice. */
const noticeOf = (args: NoticeArgs) => {
  const {
    phone,
    props: { coverage },
    state,
  } = args;
  const { lastDay, mapDay } = state;
  const { percent } = state.firstLoad;

  if (percent !== undefined) {
    return <LoadingNotice percent={percent} phone={phone} />;
  }

  const nearest =
    state.visible[polityLayer.id] !== false
      ? nearestBorders(coverage, mapDay, lastDay)
      : undefined;

  if (nearest !== undefined && nearest !== mapDay) {
    return state.closed.borders ? undefined : (
      <NoBordersNotice
        mapDay={mapDay}
        nearest={nearest}
        onClose={() => state.closeNotice('borders')}
        phone={phone}
        setMapDay={state.setMapDay}
      />
    );
  }

  return pinsNoticeOf(args);
};

const Zoom = ({
  limits,
  map,
}: { map: ShellState['map'] } & Pick<ShellState, 'limits'>) => (
  <ZoomControls
    atMax={limits.atMax}
    atMin={limits.atMin}
    onFit={() => map.current?.fit()}
    onZoomIn={() => map.current?.zoomIn()}
    onZoomOut={() => map.current?.zoomOut()}
  />
);

type LayerProps = {
  day: Day;
  ends?: ComponentProps<typeof LayersBody>['ends'];
  layers: Layer[];
  onChange: (id: LayerId, show: boolean) => void;
  visible: ShellState['visible'];
};

type PartArgs = {
  /** The map padding from the overlay box; `undefined` until the first measurement. */
  padding: Padding | undefined;
  phone: boolean;
  props: ShellProps;
  state: ShellState;
};

type ShellProps = {
  /** The part in the `action` slot, such as "Add a pin". The caller gives none on a phone. */
  action?: ReactNode;
  /** The click popup. A Pin popup wins over it. The caller gives none on a phone. */
  click?: ClickProp;
  /** The days of each contested area (`contestedDays`). The dock counts them on the Map date and draws their span. */
  contested?: Validity[];
  /** The days with a Boundary version of the level `polity`; the notice card jumps to the nearest of them. */
  coverage: Validity[];
  /** Shown in the account menu. */
  email: string;
  /** The Event window field at the end of the Pins group. The caller owns the value. */
  eventWindow?: ComponentProps<typeof EventWindowField>;
  /**
   * The Filters tab of the desktop panel and the "No pins in {year}" notice. The caller owns the
   * value. `nearest` gives the day on which a kept Pin shows nearest to a Map date. It skips a Pin
   * that starts after `lastDay`, the last day of the slider. The caller gives `nearest` only once a
   * Pin has loaded.
   */
  filters?: {
    nearest?: (day: Day, lastDay: Day) => Day | undefined;
    onChange: (value: PinFilters) => void;
    /** The Persons for the Person and Surname fields. Without it, the tab has the Event type field only. */
    people?: FilterPeople;
    value: PinFilters;
  };
  /** The letter on the Avatar. */
  initial: string;
  /** The layers the map draws. */
  layers: Layer[];
  /** A click on empty map, Esc, a Map date that hides the open Pin, or the Pins row switched off. Keep its identity stable. */
  onClosePin?: () => void;
  /** A click on empty map, with its point. `onClosePin` runs first. */
  onEmptyClick?: (point: ClickPoint) => void;
  /** A click on a Pin, with its id. */
  onOpenPin?: (id: string) => void;
  onSignOut: () => Promise<unknown>;
  /**
   * The panel in the place of the Layers panel on a desktop, made from the Map date and the Polity
   * on it. With no node, the Layers panel shows. A phone shows none.
   */
  panel?: (map: ShellMap) => ReactNode;
  /** The Pin whose popup is open. */
  pin?: PinProp;
  /** The search of the `search` slot: the bar on a desktop, the Account pill on a phone. */
  search?: Search;
  /** The modal sheet of a phone, such as the Person sheet. A desktop draws none. */
  sheet?: (map: ShellMap) => ReactNode;
  sources: Source[];
  /** A `Toast` for the result of an action, at the bottom centre above the dock. */
  toast?: ReactNode;
};

/** The point of a click popup, as the lookup reads it. */
const clickPoint = ({ position: [longitude, latitude] }: ClickProp) => ({
  latitude,
  longitude,
});

/** The place of the `toast` slot: the bottom centre of the free map area, above the dock. */
export const MapToast = ({ children }: { children: ReactNode }) => (
  <div className={styles.toast}>{children}</div>
);

/** The error toast of a failed boundary file. A retry that fails again has a new attempt, so the toast shows again. */
const useBordersToast = (
  { chain, map }: Pick<ShellState, 'chain' | 'map'>,
  phone: boolean
) =>
  useErrorToast(
    {
      failed: chain.failed,
      key: chain.attempt,
      retry: () => {
        chain.retry();
        map.current?.reload(POLITIES_SOURCE);
      },
    },
    'The borders did not load.',
    phone
  );

const MapPane = ({ padding, phone, props, state }: PartArgs) => {
  const { click, onClosePin, onEmptyClick, onOpenPin, pin, toast } = props;
  const bordersToast = useBordersToast(state, phone);
  // `toast` is `false` or `undefined` while no other toast shows, so `||` and not `??`.
  const shownToast = toast || bordersToast;

  return (
    <>
      {/* MapView fits the first view with the padding it gets at creation, so it waits for the first measurement. */}
      {padding && (
        <MapView
          clicked={click?.position}
          eventWindow={props.eventWindow?.value}
          filterValue={props.filters?.value}
          handle={state.map}
          layers={props.layers}
          lookupSource={state.chain.lookupSource}
          mapDay={state.mapDay}
          onEmptyClick={point => {
            onClosePin?.();
            onEmptyClick?.(point);

            // A phone has no click popup: the date sheet shows the point.
            if (phone) {
              state.setTapped(point);
              state.setSheetExpanded(true);
            }
          }}
          onLoad={state.firstLoad.onLoad}
          onOpenPin={id => {
            // A tap on a Pin opens the date sheet on a phone. Esc and a hidden Pin leave it open under the finger. Only the X folds it.
            if (phone) {
              state.setSheetExpanded(true);
              state.setTapped(null);
            }

            onOpenPin?.(id);
          }}
          onOpenPoint={state.setPoint}
          onZoomLimits={state.setLimits}
          open={pin?.open}
          padding={padding}
          pageFetched={[POLITIES_SOURCE]}
          visible={state.visible}
        />
      )}
      {!phone &&
        state.point &&
        (pin?.popup('floating', state.mapDay, state.point) ??
          (click &&
            click.popup(state.point, state.chain.chainAt(clickPoint(click)))))}
      {shownToast && <MapToast>{shownToast}</MapToast>}
    </>
  );
};

const Account = ({
  phone,
  props,
  search,
  state,
}: { search?: SearchFieldProps } & Pick<
  PartArgs,
  'phone' | 'props' | 'state'
>) => (
  <AccountMenu
    email={props.email}
    initial={props.initial}
    onOpenSources={() => state.setShowSources(true)}
    onSignOut={props.onSignOut}
    phone={phone}
    search={search}
  />
);

/** The legend of the marks that the map draws. */
const DrawnLegend = () => <Legend rows={LEGEND_ROWS} />;

/** The desktop panel: one tab, "Layers", over the groups, and the legend at the end. With `filters` it also has the "Filters" tab. */
const LayersTab = ({
  filters,
  onSelect,
  selected,
  ...props
}: LayerProps &
  Pick<ComponentProps<typeof MapPanel>, 'onSelect' | 'selected'> &
  Pick<ShellProps, 'filters'>) =>
  filters ? (
    <MapPanel
      layers={<LayersBody {...props} />}
      legend={<DrawnLegend />}
      onChange={filters.onChange}
      onSelect={onSelect}
      people={filters.people}
      selected={selected}
      value={filters.value}
    />
  ) : (
    <Panel
      bodyId={LAYERS_BODY_ID}
      end={<DrawnLegend />}
      gap='m'
      label={PANEL_LABEL}
      selected='layers'
      tabs={LAYERS_TABS}>
      <LayersBody {...props} />
    </Panel>
  );

type SearchState = Pick<
  ShellState,
  'chain' | 'lastDay' | 'mapDay' | 'setMapDay' | 'setSheetExpanded'
>;

/**
 * Selects the name on the next focus of a phone field (D3). `arm` asks for it, and `clear` (a
 * change of the text) cancels it. The handlers go on the input. React keeps the state of
 * `useState`, so the flags survive each render.
 */
const useSelectOnFocus = () => {
  const [focus] = useState(() => {
    const selectOnFocus = { current: false };
    const keepSelection = { current: false };

    return {
      arm: () => {
        selectOnFocus.current = true;
      },
      clear: () => {
        selectOnFocus.current = false;
        keepSelection.current = false;
      },
      onBlur: () => {
        keepSelection.current = false;
      },
      // iOS Safari can move the caret after `select()` in the focus handler, so the select waits one frame.
      onFocus: (event: FocusEvent<HTMLInputElement>) => {
        if (!selectOnFocus.current) return;

        selectOnFocus.current = false;
        keepSelection.current = true;

        const input = event.currentTarget;

        requestAnimationFrame(() => input.select());
      },
      // The mouseup of the tap that focused the field can also move the caret, so the hook cancels the first one.
      onMouseUp: (event: MouseEvent<HTMLInputElement>) => {
        if (!keepSelection.current) return;

        keepSelection.current = false;
        event.preventDefault();
      },
    };
  });

  return focus;
};

/**
 * After each pick the field holds the name. The desktop keeps focus and selects the text, so a
 * letter starts a new search. A phone blurs the field, so the keyboard closes, and
 * selects the text on the next focus (D3); a change of the text ends that. A phone pick that
 * shows a message folds the date sheet, so the toast sits above it (D5). `SearchBar` has no ref,
 * so the caller's box finds the input.
 */
const useSearchField = (
  box: RefObject<HTMLDivElement | null>,
  search: Search,
  state: SearchState,
  phone: boolean,
  onMove: (move: SearchMove) => void
) => {
  const [picks, setPicks] = useState(0);
  const handled = useRef(0);
  const focus = useSelectOnFocus();
  const { chain, lastDay, mapDay, setMapDay, setSheetExpanded } = state;
  const { onMapDay, results } = search;
  const { polityAt } = chain;
  const map = useMemo<SearchMap>(
    () => ({ lastDay, mapDay, polity: polityAt, setMapDay }),
    [lastDay, mapDay, polityAt, setMapDay]
  );
  const groups = useMemo(() => results(map), [map, results]);

  // The search closes a message that names the old Map date (D16).
  useEffect(() => {
    onMapDay(mapDay);
  }, [mapDay, onMapDay]);

  useEffect(() => {
    if (picks === handled.current) return;

    handled.current = picks;

    const input = box.current!.querySelector('input')!;

    if (phone) {
      input.blur();
      focus.arm();
    } else {
      input.focus();
      input.select();
    }
  }, [box, focus, phone, picks]);

  return {
    disabled: search.disabled,
    empty: search.empty,
    onBlur: focus.onBlur,
    onChange: event => {
      focus.clear();
      search.onChange(event.target.value);
    },
    onFocus: focus.onFocus,
    onMouseUp: focus.onMouseUp,
    onPick: row => {
      const { message, move } = search.onPick(row, map);

      if (move) onMove(move);

      if (phone && message) setSheetExpanded(false);

      setPicks(count => count + 1);
    },
    results: groups,
    value: search.value,
  } satisfies SearchFieldProps;
};

/** The search field in the `search` slot of `MapLayout`: the bar on a desktop, the Account pill on a phone. The box adds no layout. */
const SearchSlot = ({
  onMove,
  phone,
  props,
  search,
  state,
}: {
  onMove: (move: SearchMove) => void;
  search: Search;
} & Pick<PartArgs, 'phone' | 'props' | 'state'>) => {
  const box = useRef<HTMLDivElement>(null);
  const field = useSearchField(box, search, state, phone, onMove);

  return (
    <div className={styles.search} ref={box}>
      {phone ? (
        <Account phone props={props} search={field} state={state} />
      ) : (
        <SearchBar {...field} form='bar' />
      )}
    </div>
  );
};

/** The `search` slot of `MapLayout` for a `search` prop. With none, a phone has the Account pill alone. */
const searchSlot = (phone: boolean, props: ShellProps, state: ShellState) =>
  props.search
    ? {
        search: (
          <SearchSlot
            onMove={state.moveTo}
            phone={phone}
            props={props}
            search={props.search}
            state={state}
          />
        ),
      }
    : {};

/** The tabs of the desktop panel, on the tab that the shell holds. */
const tabsOf = (
  layerProps: LayerProps,
  { filters }: ShellProps,
  state: ShellState
) => (
  <LayersTab
    {...layerProps}
    filters={filters}
    onSelect={state.setSheetTab}
    selected={state.sheetTab}
  />
);

/** What the shell gives the `panel` prop of a desktop and the `sheet` prop of a phone. */
const shellMapOf = (state: ShellState): ShellMap => ({
  afterClose: close => () => {
    close();
    state.setCloses(count => count + 1);
  },
  foldSheet: () => state.setSheetExpanded(false),
  lastDay: state.lastDay,
  mapDay: state.mapDay,
  moveTo: state.moveTo,
  polity: state.chain.polityAt,
  showPoint: position => state.map.current?.centreOn(position),
});

/** The credits line of the map. */
const creditsOf = (sources: Source[], state: ShellState) => {
  // The areas and the districts draw from the Polities source, so a row of any of the three layers keeps its credit.
  // `visible` has a key only for a layer the page passes.
  const showPolities =
    state.visible[polityLayer.id] !== false ||
    state.visible[areaLayer.id] === true ||
    state.visible[DISTRICT_ROW] === true;

  return (
    <Credits
      collapsible
      onOpenAttributions={() => state.setShowSources(true)}
      showPolities={showPolities}
      sources={sources}
    />
  );
};

const ShellLayout = ({
  dockRef,
  layerProps,
  overlayRef,
  padding,
  phone,
  props,
  state,
}: {
  dockRef: RefObject<HTMLDivElement | null>;
  layerProps: LayerProps;
  overlayRef: RefObject<HTMLDivElement | null>;
} & PartArgs) => {
  const { action, contested, coverage, panel, pin } = props;
  const credits = creditsOf(props.sources, state);
  const borders = (day: Day) => nearestBorders(coverage, day, state.lastDay);
  const account = <Account phone={phone} props={props} state={state} />;

  return (
    <MapLayout
      {...accountSlots(phone, account)}
      {...searchSlot(phone, props, state)}
      action={action}
      credits={phone ? undefined : credits}
      dock={
        <Dock
          borders={borders}
          contested={contested}
          credits={credits}
          phone={phone}
          pin={pin}
          state={state}
        />
      }
      dockRef={dockRef}
      layers={
        phone ? (
          <LayersButton onClick={() => state.setShowLayers(true)} />
        ) : undefined
      }
      overlay={noticeOf({ phone, props, state })}
      overlayAt='top'
      overlayRef={overlayRef}
      panel={
        phone
          ? undefined
          : (panel?.(shellMapOf(state)) ?? tabsOf(layerProps, props, state))
      }
      zoom={phone ? undefined : <Zoom limits={state.limits} map={state.map} />}>
      <MapPane padding={padding} phone={phone} props={props} state={state} />
    </MapLayout>
  );
};

/** The field for `LayersBody`. The mark starts the `event-window-redraw` measure of `MapView`. */
const endsOf = (eventWindow: ShellProps['eventWindow']): LayerProps['ends'] =>
  eventWindow && {
    pins: (
      <EventWindowField
        onChange={value => {
          performance.mark('event-window-change');
          eventWindow.onChange(value);
        }}
        value={eventWindow.value}
      />
    ),
  };

/** The mark that starts the `filter-redraw` measure of `MapView`. Call it before each change of the filters. */
export const markFilterChange = () => performance.mark('filter-change');

/** The props with a mark in each `filters.onChange`. */
const withFilterMark = (props: ShellProps): ShellProps => {
  const { filters } = props;

  return filters
    ? {
        ...props,
        filters: {
          ...filters,
          onChange: value => {
            markFilterChange();
            filters.onChange(value);
          },
        },
      }
    : props;
};

/** The boxes of the layout that the shell measures: the dock, and the free area over the map. */
const useMeasuredBoxes = () => {
  const overlay = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);

  // The dock height goes first, so the first padding already has it.
  useDockHeight(dock);

  return { dock, overlay, padding: useFreeArea(overlay) };
};

export const MapShell = (shellProps: ShellProps) => {
  const props = withFilterMark(shellProps);
  const { eventWindow, layers, onClosePin, pin, sources } = props;
  const phone = usePhone();
  const state = useShellState(layers);
  const { dock, overlay, padding } = useMeasuredBoxes();
  const layerProps: LayerProps = {
    day: state.mapDay,
    ends: endsOf(eventWindow),
    layers,
    onChange: (id, show) =>
      state.setVisible(current => ({ ...current, [id]: show })),
    visible: state.visible,
  };

  useClosePin(pin, state, onClosePin);
  // After a panel closes through `afterClose`, the focus goes to the selected tab of the panel that
  // comes back (M3.4.6 D7). After a notice card closes, it goes to the Map date.
  useFocusOnCount(state.closes, focusPanel);
  useFocusOnCount(state.dateFocus, focusDate);
  useSheetOnNewPin(pin?.open.id, phone, state.setSheetExpanded);

  return (
    <>
      <ShellLayout
        dockRef={dock}
        layerProps={layerProps}
        overlayRef={overlay}
        padding={padding}
        phone={phone}
        props={props}
        state={state}
      />
      {phone &&
        (props.filters ? (
          <MapSheet
            layers={<LayersBody {...layerProps} />}
            legend={<DrawnLegend />}
            onChange={props.filters.onChange}
            onClose={() => state.setShowLayers(false)}
            onSelect={state.setSheetTab}
            open={state.showLayers}
            people={props.filters.people}
            selected={state.sheetTab}
            value={props.filters.value}
          />
        ) : (
          <Sheet
            onClose={() => state.setShowLayers(false)}
            open={state.showLayers}
            title='Layers'>
            <LayersBody {...layerProps} />
            <DrawnLegend />
          </Sheet>
        ))}
      {phone && props.sheet?.(shellMapOf(state))}
      <SourcesDialog
        onClose={() => state.setShowSources(false)}
        open={state.showSources}
        sources={sources}
      />
    </>
  );
};
