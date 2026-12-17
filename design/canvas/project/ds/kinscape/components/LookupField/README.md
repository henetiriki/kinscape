A text field with a Look up button at its end.

## Design

- **Look up field:** A label, then a row of the Text field and a secondary M `Button` "Look up", 8px apart. Both are 40px high and align to the top, so a message under the field never moves the button. The field fills the row. The list or message sits under the row, at its full width.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `busy` | `boolean` | no | Shows the busy state of the Look up button while a lookup runs. |
| `children` | `ReactNode` | no | The results list or a message, under the row. |
| `date` | `boolean \| "fill"` | no | The map date look: 180px wide, mono, centred. `fill` takes the width of its container instead. |
| `defaultShown` | `boolean` | no | A password starts shown, as text. |
| `error` | `ReactNode` | no | The problem, shown under the field in place of `helper`. Marks the field as in error. |
| `helper` | `ReactNode` | no |  |
| `label` | `string` | yes |  |
| `lookUpDisabled` | `boolean` | no | Disables the Look up button. The button is also disabled while `busy`. |
| `mark` | `"error" \| "warning"` | no | Marks the field when its message is shown elsewhere, or as a warning. |
| `onLookUp` | `() => void` | yes |  |
| `shortcut` | `string` | no | A key that focuses the field when no text input has focus. A search field shows it as a hint. |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
| `type` | `"search" \| "text" \| "email" \| "password"` | no |  |

The other attributes of its HTML element go to the element.
