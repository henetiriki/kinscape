A text field that picks one Person (PIN-01).

## Design

- **Person field:** a Text field that picks one Person. The panel is 304px wide, so the field is 264px. A Picker row needs more than the 264px field, so the list is a popover 512px wide. It opens 4px under the field, on its left edge, over the map. It shows at most three rows and scrolls past them. If no Person matches, a 264px notice replaces the list. `PersonField.tsx` holds its copy. The error follows the Text field, and `pin-messages.ts` holds its copy.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `defaultPerson` | `PersonSummary` | no | A Person to start with, picked. |
| `error` | `ReactNode` | no | The problem, shown under the field. The field is also required. |
| `onChange` | `(person: PersonSummary \| undefined) => void` | yes | Called with the Person that a pick chose, and with `undefined` when the user types after a pick. |
| `people` | `PersonSummary[]` | yes | Every Person of the Tree. The caller gives no empty list. |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
