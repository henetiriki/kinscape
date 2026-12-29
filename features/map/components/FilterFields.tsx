import type { ComponentProps } from 'react';

import type { ChipOption } from '@ks/app/components/actions/types';

import { Button } from '@ks/app/components/actions/Button';
import { ChipGroup } from '@ks/app/components/actions/ChipGroup';
import { SelectField } from '@ks/app/components/forms/SelectField';
import { TokenField } from '@ks/app/components/forms/TokenField';

import styles from '@ks/features/map/components/FilterFields.module.css';

type BranchPersonProps = {
  /** The Persons of the second field. */
  branchPeople: Choice[];
  branchPerson: string;
  /** The label of the second field, such as "Ancestors of". */
  branchPersonLabel: string;
  onBranchPersonChange: (value: string) => void;
};

type BranchProps = {
  branch: string;
  /** True while the Persons or the parent links load or after one failed to load. */
  branchDisabled?: boolean;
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

/** A list of choices that gives the picked value. */
const PickField = ({
  onPick,
  ...rest
}: { onPick: (value: string) => void } & Omit<
  ComponentProps<typeof SelectField>,
  'onChange'
>) => <SelectField {...rest} onChange={event => onPick(event.target.value)} />;

const PersonPick = ({
  onPersonChange,
  people,
  person,
  personDisabled,
}: PersonProps) => (
  <PickField
    disabled={personDisabled}
    label='Person'
    onPick={onPersonChange}
    options={people}
    value={person}
  />
);

/**
 * The Filters tab, in order: Person, Surname, Event type, Branch and the second Person field of
 * Branch. The caller holds every value. A field shows only when the caller gives its props (M3.3.4
 * gives the Event type field only).
 */
export const FilterFields = (
  props: Optional<BranchPersonProps> &
    Optional<BranchProps> &
    Optional<EventProps> &
    Optional<PersonProps> &
    Optional<SurnameProps>
) => (
  <div className={styles.fields}>
    {props.people && <PersonPick {...props} />}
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
      <PickField
        disabled={props.branchDisabled}
        label='Branch'
        onPick={props.onBranchChange}
        options={props.branches}
        value={props.branch}
      />
    )}
    {props.branchPeople && (
      <PickField
        disabled={props.branchDisabled}
        label={props.branchPersonLabel}
        onPick={props.onBranchPersonChange}
        options={props.branchPeople}
        value={props.branchPerson}
      />
    )}
  </div>
);

/** The Panel's `end` node on the Filters tab: a button at the left of the body's end. */
export const ClearFilters = ({ onClear }: { onClear: () => void }) => (
  <Button onClick={onClear}>Clear filters</Button>
);
