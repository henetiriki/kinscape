'use client';

import type { ComponentProps } from 'react';

import type { MapPanel } from '@ks/features/map/components/MapPanel';

import { Sheet } from '@ks/app/components/overlays/Sheet';
import {
  FiltersBody,
  PANEL_LABEL,
  panelTab,
  panelTabs,
} from '@ks/features/map/components/MapPanel';

import styles from '@ks/features/map/components/MapSheet.module.css';

const BODY_ID = 'layers-sheet-body';

type Props = ComponentProps<typeof MapPanel> & {
  onClose: () => void;
  /** The tab that the user chose last. The caller owns it, so a reopen shows the same tab. */
  onSelect: (value: ReturnType<typeof panelTab>) => void;
  open: boolean;
  selected: ReturnType<typeof panelTab>;
};

/** The phone form of `MapPanel`: a sheet with the tabs "Layers" and "Filters". */
export const MapSheet = ({
  layers,
  legend,
  onChange,
  onClose,
  onSelect,
  open,
  people,
  selected,
  value,
}: Props) => (
  <Sheet
    onClose={onClose}
    open={open}
    tabs={{
      bodyId: BODY_ID,
      label: PANEL_LABEL,
      onSelect: tab => onSelect(panelTab(tab)),
      selected,
      tabs: panelTabs(value, BODY_ID),
    }}>
    {selected === 'layers' ? (
      <div className={styles.tab} data-gap='m'>
        {layers}
        {legend}
      </div>
    ) : (
      <div className={styles.tab} data-gap='l'>
        <FiltersBody onChange={onChange} people={people} value={value} />
      </div>
    )}
  </Sheet>
);
