The results of a search (EXP-04): a listbox of groups.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `activeId` | `string` | no | The option id (`optionId`) of the active row. |
| `empty` | `string` | yes | The line that shows when no group has a row. |
| `footer` | `ReactNode` | no | A line under the rows, such as a credit. The arrow keys skip it. |
| `groups` | `ResultGroup[]` | yes |  |
| `id` | `string` | yes |  |
| `label` | `string` | yes |  |
| `onPick` | `OnPick` | yes |  |
