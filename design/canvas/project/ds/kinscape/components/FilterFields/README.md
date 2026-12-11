The Filters tab, in order: Person, Surname, Event type, Branch and the second Person field of Branch.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `branch` | `string` | no |  |
| `branchDisabled` | `boolean` | no | True while the Persons or the parent links load or after one failed to load. |
| `branches` | `Choice[]` | no |  |
| `branchPeople` | `Choice[]` | no | The Persons of the second field. |
| `branchPerson` | `string` | no |  |
| `branchPersonLabel` | `string` | no | The label of the second field, such as "Ancestors of". |
| `events` | `string[]` | no | The chosen Event types. |
| `eventTypes` | `ChipOption[]` | no |  |
| `onBranchChange` | `((value: string) => void)` | no |  |
| `onBranchPersonChange` | `((value: string) => void)` | no |  |
| `onEventToggle` | `((value: string) => void)` | no |  |
| `onPersonChange` | `((value: string) => void)` | no |  |
| `onSurnamesChange` | `((values: string[]) => void)` | no |  |
| `people` | `Choice[]` | no |  |
| `person` | `string` | no |  |
| `personDisabled` | `boolean` | no | True while the Persons load or after they failed to load. |
| `surnameHelper` | `string` | no | A line under Surname, such as what the field matches. |
| `surnames` | `string[]` | no |  |
| `surnamesDisabled` | `boolean` | no | True while the Persons load or after they failed to load. |

It takes one of these forms. Required props: `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onBranchPersonChange`, `onEventToggle`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onBranchPersonChange`, `onEventToggle`, `onPersonChange`, `people`, `person`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onBranchPersonChange`, `onEventToggle`, `onSurnamesChange`, `surnames`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onBranchPersonChange`, `onEventToggle`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `onBranchChange`, `onBranchPersonChange`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `onBranchChange`, `onBranchPersonChange`, `onPersonChange`, `people`, `person`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `onBranchChange`, `onBranchPersonChange`, `onSurnamesChange`, `surnames`; or `branch`, `branchPeople`, `branchPerson`, `branchPersonLabel`, `branches`, `onBranchChange`, `onBranchPersonChange`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `eventTypes`, `events`, `onBranchPersonChange`, `onEventToggle`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `eventTypes`, `events`, `onBranchPersonChange`, `onEventToggle`, `onPersonChange`, `people`, `person`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `eventTypes`, `events`, `onBranchPersonChange`, `onEventToggle`, `onSurnamesChange`, `surnames`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `eventTypes`, `events`, `onBranchPersonChange`, `onEventToggle`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `onBranchPersonChange`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `onBranchPersonChange`, `onPersonChange`, `people`, `person`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `onBranchPersonChange`, `onSurnamesChange`, `surnames`; or `branchPeople`, `branchPerson`, `branchPersonLabel`, `onBranchPersonChange`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`, `onPersonChange`, `people`, `person`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`, `onSurnamesChange`, `surnames`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`; or `branch`, `branches`, `onBranchChange`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branch`, `branches`, `onBranchChange`, `onPersonChange`, `people`, `person`; or `branch`, `branches`, `onBranchChange`, `onSurnamesChange`, `surnames`; or `branch`, `branches`, `onBranchChange`; or `eventTypes`, `events`, `onEventToggle`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `eventTypes`, `events`, `onEventToggle`, `onPersonChange`, `people`, `person`; or `eventTypes`, `events`, `onEventToggle`, `onSurnamesChange`, `surnames`; or `eventTypes`, `events`, `onEventToggle`; or `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `onPersonChange`, `people`, `person`; or `onSurnamesChange`, `surnames`; or none.
