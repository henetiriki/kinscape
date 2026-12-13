One name of a Place (EXP-04): the name, an optional From and To, and a button that removes it.

## Design

- **Place name row:** A `TextField` "Name", a `FuzzyDateField` "From", a `FuzzyDateField` "To" and a `close` `IconButton` named "Remove {name}". From and To are `--size-date-field` wide.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `checks` | `number` | no | A count that the caller raises when it sets the dates of the row: a new count makes the date fields read `row` again. |
| `errors` | `Partial<NameRow>` | no | The message of each field that a check refused. |
| `onChange` | `(row: NameRow) => void` | yes |  |
| `onRemove` | `() => void` | yes |  |
| `row` | `NameRow` | yes |  |
