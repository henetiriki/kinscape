'use client';

import type { Dispatch, ReactNode, SetStateAction } from 'react';

import { useCallback, useRef, useState } from 'react';

import type { ClickPoint } from '@ks/app/components/overlays/types';
import type { ClickProp, PanelMap } from '@ks/features/map';
import type { FixedPlace } from '@ks/features/people';
import type { PolityPart } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import {
  createPinAction,
  lookUpAddressAction,
  updatePinAction,
} from '@ks/app/@map/actions';
import { usePhone } from '@ks/app/components/foundation/usePhone';
import { ClickPopup } from '@ks/app/components/overlays/ClickPopup';
import { useDismiss } from '@ks/app/components/overlays/useDismiss';
import { AddPinButton } from '@ks/features/map';
import { PinForm, useReloadPlaces } from '@ks/features/people';
import { usePinEdit, useWritePin } from '@ks/features/pins';

/**
 * The flow: closed, the click popup at a point, the add panel with an optional point or an
 * existing Place, or the edit panel of a Pin. `again` counts each panel that opens, so each one
 * gets a new key. A save that ends late closes only the panel with its own `again`.
 */
type Flow =
  | {
      again: number;
      give?: boolean;
      id: PinId;
      kind: 'edit';
      placeId?: PlaceId;
    }
  | { again: number; kind: 'panel'; place?: FixedPlace; point?: ClickPoint }
  | { kind: 'click'; point: ClickPoint }
  | { kind: 'closed' };

type PinId = MapPin['id'];
type PlaceId = MapPin['placeId'];

const CLOSED: Flow = { kind: 'closed' };

type Result = {
  action?: ReactNode;
  /** Opens the panel at an existing Place, with empty fields, and closes the click popup. */
  addHere?: (place: FixedPlace) => void;
  /** The click popup, for the `click` prop of `MapShell`. */
  click?: ClickProp;
  /** Closes the click popup, and leaves an open panel alone. */
  closeClick?: () => void;
  /**
   * Opens the edit panel for a Pin, with the id of its own Place, and replaces any open panel or
   * click popup. `give` is "Give a place": the form starts with "Place not known" off (PIN-10).
   */
  edit?: (id: PinId, placeId?: PlaceId, give?: boolean) => void;
  /**
   * A click on empty map: opens the click popup, or sets the point of an open panel. A panel at an
   * existing Place keeps its Place, and an edit panel keeps its fields; neither opens a popup.
   */
  onEmptyClick?: (point: ClickPoint) => void;
  /** The panel of an open flow, made from the Map date and the Polity on it (M3.3.12 D10). */
  panel?: (map: PanelMap) => ReactNode;
};

/**
 * The save of both flows. An ok answer writes its `MapPin` to the cached Pins, and marks the named
 * Places as stale, so place search lists a new name. It does not depend on the open panel, so a save
 * that ends after Cancel or Esc still writes.
 */
const useSave = (
  action: typeof createPinAction | typeof updatePinAction,
  onSaved: (chain: PolityPart[]) => void
) => {
  const write = useWritePin();
  const reloadPlaces = useReloadPlaces();

  return useCallback(
    async (input: unknown) => {
      const result = await action(input);

      if (result.ok) {
        write(result.value.pin);
        reloadPlaces();
        onSaved(result.value.chain);
      }

      return result;
    },
    [action, onSaved, reloadPlaces, write]
  );
};

const clickPopup = (
  point: ClickPoint,
  open: (point: ClickPoint) => void,
  close: () => void
): ClickProp => ({
  popup: ({ x, y }, chain) => (
    <ClickPopup
      chain={chain}
      onAdd={open}
      onClose={close}
      point={point}
      x={x}
      y={y}
    />
  ),
  position: [point.longitude, point.latitude],
});

/** The form sends the address text. The action takes it as `{ address }`. */
const lookUp = (address: string) => lookUpAddressAction({ address });

/** The edit panel. It asks for the fields of the Pin when it mounts, so a closed panel sends no request. */
const EditPanel = ({
  give,
  id,
  map,
  onCancel,
  onSave,
  onSaved,
  placeId,
}: {
  give?: boolean;
  id: PinId;
  map: PanelMap;
  onCancel: () => void;
  onSave: (input: unknown) => Promise<{ ok: boolean }>;
  onSaved: () => void;
  placeId?: PlaceId;
}) => {
  const query = usePinEdit(id);

  return (
    <PinForm
      edit={{ id, placeId, query }}
      give={give}
      map={map}
      onCancel={onCancel}
      onLookUp={lookUp}
      onSave={onSave}
      onSaved={onSaved}
      showPoint={map.showPoint}
    />
  );
};

/** The flow after a click on empty map. */
const afterEmptyClick = (current: Flow, point: ClickPoint): Flow => {
  if (current.kind === 'edit') return current;

  if (current.kind !== 'panel') return { kind: 'click', point };

  return current.place ? current : { ...current, point };
};

// The setters of the flow. Each one that opens a panel counts in `again` (see `Flow`).
const useFlowActions = (setFlow: Dispatch<SetStateAction<Flow>>) => {
  const again = useRef(0);

  return {
    addHere: useCallback(
      (place: FixedPlace) => {
        again.current += 1;
        setFlow({ again: again.current, kind: 'panel', place });
      },
      [setFlow]
    ),
    close: useCallback(() => setFlow(CLOSED), [setFlow]),
    closeClick: useCallback(
      () => setFlow(current => (current.kind === 'click' ? CLOSED : current)),
      [setFlow]
    ),
    closeOwn: useCallback(
      (own: number) =>
        setFlow(current =>
          current.kind !== 'click' &&
          current.kind !== 'closed' &&
          current.again === own
            ? CLOSED
            : current
        ),
      [setFlow]
    ),
    edit: useCallback(
      (id: PinId, placeId?: PlaceId, give?: boolean) => {
        again.current += 1;
        setFlow({ again: again.current, give, id, kind: 'edit', placeId });
      },
      [setFlow]
    ),
    onEmptyClick: useCallback(
      (point: ClickPoint) =>
        setFlow(current => afterEmptyClick(current, point)),
      [setFlow]
    ),
    openPanel: useCallback(
      (point?: ClickPoint) => {
        again.current += 1;
        setFlow({ again: again.current, kind: 'panel', point });
      },
      [setFlow]
    ),
  };
};

/** The panel of an open flow: the add form or the edit form. */
const panelOf = (
  flow: Flow,
  close: () => void,
  closeOwn: (own: number) => void,
  save: (input: unknown) => Promise<{ ok: boolean }>,
  saveEdit: (input: unknown) => Promise<{ ok: boolean }>
) => {
  if (flow.kind === 'panel') {
    const addPanel = (map: PanelMap) => (
      <PinForm
        key={flow.again}
        map={map}
        onCancel={close}
        onLookUp={lookUp}
        onSave={save}
        onSaved={() => closeOwn(flow.again)}
        place={flow.place}
        point={flow.point}
        showPoint={map.showPoint}
      />
    );

    return addPanel;
  }

  if (flow.kind !== 'edit') return undefined;

  const editPanel = (map: PanelMap) => (
    <EditPanel
      give={flow.give}
      id={flow.id}
      key={`edit-${flow.again}`}
      map={map}
      onCancel={close}
      onSave={saveEdit}
      onSaved={() => closeOwn(flow.again)}
      placeId={flow.placeId}
    />
  );

  return editPanel;
};

/**
 * The state of the add and edit flows (PIN-01, PIN-02, NFR-05). On a desktop it gives the button
 * while no panel is open. It gives the panel while one is open, and the click popup after a click
 * on empty map. One panel slot holds one form: a new `addHere` or `edit` replaces the open form and drops its
 * typed values. A click on empty map with the add panel open sets its point and opens no popup. A
 * click with the edit panel open changes nothing. A phone gets none of these. A saved Pin closes the
 * panel and goes into the cached Pins, which then load again (`useWritePin`). A save that ends
 * after Cancel or Esc closed the panel also writes, because the server saved the Pin. Each saved Pin
 * calls `onSaved` with its chain.
 */
export const useAddPin = (onSaved: (chain: PolityPart[]) => void): Result => {
  const phone = usePhone();
  const [flow, setFlow] = useState<Flow>(CLOSED);
  const {
    addHere,
    close,
    closeClick,
    closeOwn,
    edit,
    onEmptyClick,
    openPanel,
  } = useFlowActions(setFlow);
  const save = useSave(createPinAction, onSaved);
  const saveEdit = useSave(updatePinAction, onSaved);

  // Esc closes the popup when nothing else owns it; Esc inside the popup closes it too.
  useDismiss(flow.kind === 'click', close, { escape: true });

  if (phone) {
    // A phone shows none of the flow, so it drops the state. A later desktop width starts closed.
    if (flow.kind !== 'closed') setFlow(CLOSED);

    return {};
  }

  return {
    action:
      flow.kind === 'panel' || flow.kind === 'edit' ? undefined : (
        <AddPinButton onClick={() => openPanel()} />
      ),
    addHere,
    click:
      flow.kind === 'click'
        ? clickPopup(flow.point, openPanel, close)
        : undefined,
    closeClick,
    edit,
    onEmptyClick,
    panel: panelOf(flow, close, closeOwn, save, saveEdit),
  };
};
