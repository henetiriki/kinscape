The list of a `PersonField`: a row for each match, or the no-match notice.

## Design

- **Person field:** a Text field that picks one Person. The panel is 304px wide, so the field is 264px. A Picker row needs more than the 264px field, so the list is a popover 512px wide. It opens 4px under the field, on its left edge, over the map. It shows at most three rows and scrolls past them. If no Person matches, a 264px notice replaces the list. `PersonField.tsx` holds its copy. The error follows the Text field, and `pin-messages.ts` holds its copy.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `activeId` | `string` | no | The id of the row with the focus look: `id`, a hyphen and the Person's id. |
| `id` | `string` | yes |  |
| `onPick` | `(person: PersonSummary) => void` | yes |  |
| `place` | `{ left: number; top: number; }` | no | The viewport point of the list's top left corner. |
| `query` | `string` | yes | The text that the user typed. The no-match notice quotes it. |
| `rows` | `Rows` | yes | Each match, with the spelling variant that matched. |
