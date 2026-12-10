The Filters tab, in order: Person, Surname, Event type, Branch.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `branch` | `string` | no |  |
| `branches` | `Choice[]` | no |  |
| `events` | `string[]` | no | The chosen Event types. |
| `eventTypes` | `ChipOption[]` | no |  |
| `onBranchChange` | `((value: string) => void)` | no |  |
| `onEventToggle` | `((value: string) => void)` | no |  |
| `onPersonChange` | `((value: string) => void)` | no |  |
| `onSurnamesChange` | `((values: string[]) => void)` | no |  |
| `people` | `Choice[]` | no |  |
| `person` | `string` | no |  |
| `personDisabled` | `boolean` | no | True while the Persons load or after they failed to load. |
| `surnameHelper` | `string` | no | A line under Surname, such as what the field matches. |
| `surnames` | `string[]` | no |  |
| `surnamesDisabled` | `boolean` | no | True while the Persons load or after they failed to load. |

It takes one of these forms. Required props: `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`, `onPersonChange`, `people`, `person`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`, `onSurnamesChange`, `surnames`; or `branch`, `branches`, `eventTypes`, `events`, `onBranchChange`, `onEventToggle`; or `branch`, `branches`, `onBranchChange`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `branch`, `branches`, `onBranchChange`, `onPersonChange`, `people`, `person`; or `branch`, `branches`, `onBranchChange`, `onSurnamesChange`, `surnames`; or `branch`, `branches`, `onBranchChange`; or `eventTypes`, `events`, `onEventToggle`, `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `eventTypes`, `events`, `onEventToggle`, `onPersonChange`, `people`, `person`; or `eventTypes`, `events`, `onEventToggle`, `onSurnamesChange`, `surnames`; or `eventTypes`, `events`, `onEventToggle`; or `onPersonChange`, `onSurnamesChange`, `people`, `person`, `surnames`; or `onPersonChange`, `people`, `person`; or `onSurnamesChange`, `surnames`; or none.
