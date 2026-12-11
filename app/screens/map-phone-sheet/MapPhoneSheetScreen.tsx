'use client';

import { useState } from 'react';

import type { panelTab } from '@ks/features/map/components/MapPanel';
import type { FilterPeople } from '@ks/features/map/types';
import type { PinFilters } from '@ks/lib/domain/pins/types.ts';

import { BoardGroups, MapFrame } from '@ks/app/screens/map-frame';
import { Legend } from '@ks/features/map/components/Legend';
import { MapSheet } from '@ks/features/map/components/MapSheet';
import {
  FILTER_BRANCH_PEOPLE,
  FILTER_PEOPLE,
  SURNAME_HELPER,
} from '@ks/lib/design/samples.mts';
import { NO_FILTERS } from '@ks/lib/domain/pins/filters.mts';

/** A synthetic Person id for the second field of Branch. */
const ROSSOUW = '01900000-0000-7000-9000-0000000000b1';

const PEOPLE: FilterPeople = {
  branchChoices: [
    ...FILTER_BRANCH_PEOPLE.slice(0, 1),
    { label: 'Rossouw, Pieter (1850–1901)', value: ROSSOUW },
  ],
  branchDisabled: false,
  choices: FILTER_PEOPLE,
  disabled: false,
  helper: SURNAME_HELPER,
};

/** The filters of the board `map-phone-filters`: the surname "Rossouw" and "Descendants of" a Person. The badge shows 2. */
const START: PinFilters = {
  ...NO_FILTERS,
  branch: 'descendants',
  branchPerson: ROSSOUW as PinFilters['branchPerson'],
  surnames: ['Rossouw'],
};

const noop = () => {};

/**
 * The boards `map-phone-layers` and `map-phone-filters` show the phone sheet open over the map. The
 * design check clicks the tab "Filters" for the second board. Synthetic data throughout.
 */
export const MapPhoneSheetScreen = () => {
  const [tab, setTab] = useState<ReturnType<typeof panelTab>>('layers');
  const [value, setValue] = useState(START);

  return (
    <>
      <MapFrame />
      <MapSheet
        layers={<BoardGroups />}
        legend={<Legend />}
        onChange={setValue}
        onClose={noop}
        onSelect={setTab}
        open
        people={PEOPLE}
        selected={tab}
        value={value}
      />
    </>
  );
};
