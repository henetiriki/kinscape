import type { ChipOption } from '@ks/app/components/actions/types';

import { Button } from '@ks/app/components/actions/Button';
import { ChipGroup } from '@ks/app/components/actions/ChipGroup';
import { SelectField } from '@ks/app/components/forms/SelectField';
import { TokenField } from '@ks/app/components/forms/TokenField';

import styles from '@ks/features/map/components/FilterFields.module.css';

type BranchProps = {
  branch: string;
  branches: Choice[];
  onBranchChange: (value: string) => void;
};

type Choice = { label: string; value: string };

type EventProps = {
  /** The chosen Event types. */
  events: string[];
  eventTypes: ChipOption[];
  onEventToggle: (value: string) => void;
};

/** A field that shows when the caller gives all of its props. With none, the field is absent. */
type Optional<Props> = { [Key in keyof Props]?: never } | Props;

type PersonProps = {
  onPersonChange: (value: string) => void;
  people: Choice[];
  person: string;
  /** True while the Persons load or after they failed to load. */
  personDisabled?: boolean;
};

type SurnameProps = {
  onSurnamesChange: (values: string[]) => void;
  /** A line under Surname, such as what the field matches. */
  surnameHelper?: string;
  surnames: string[];
  /** True while the Persons load or after they failed to load. */
  surnamesDisabled?: boolean;
};

/**
 * The Filters tab, in order: Person, Surname, Event type, Branch. The caller holds every value. A
 * field shows only when the caller gives its props (M3.3.4 gives the Event type field only).
 */
export const FilterFields = (
  props: Optional<BranchProps> &
    Optional<EventProps> &
    Optional<PersonProps> &
    Optional<SurnameProps>
) => (
  <div className={styles.fields}>
    {props.people && (
      <SelectField
        disabled={props.personDisabled}
        label='Person'
        onChange={event => props.onPersonChange(event.target.value)}
        options={props.people}
        value={props.person}
      />
    )}
    {props.surnames && (
      <TokenField
        disabled={props.surnamesDisabled}
        helper={props.surnameHelper}
        label='Surname'
        onChange={props.onSurnamesChange}
        placeholder='Add a surname'
        values={props.surnames}
      />
    )}
    {props.eventTypes && (
      <ChipGroup
        label='Event type'
        onToggle={props.onEventToggle}
        options={props.eventTypes}
        selected={props.events}
      />
    )}
    {props.branches && (
      <SelectField
        label='Branch'
        onChange={event => props.onBranchChange(event.target.value)}
        options={props.branches}
        value={props.branch}
      />
    )}
  </div>
);

/** The Panel's `end` node on the Filters tab: a button at the left of the body's end. */
export const ClearFilters = ({ onClear }: { onClear: () => void }) => (
  <Button onClick={onClear}>Clear filters</Button>
);
