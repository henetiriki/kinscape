The popup of a Pin (PIN-02): the Person, the event type, both date lines and the address.

## Design

- **Pin popup:** The popup is 304px wide and sits `pin-popup-gap` left of the Pin, with its pointer on the right edge. Near the top the popup stops at the free area, and the pointer still marks the Pin.
- **Pin popup, content:** The header holds the Event glyph in `--pin` and the event type in an overline. Under it are the Person's name in `type.h3` and a Close icon button, 8px up and right. Then come the date reading in `type.title` and the recorded date in `type.mono-caption`. A `--surface-2` box (radius `radius.control`, padding 12) holds an overline and the address. The chain rows follow that box. A desktop popup ends with a primary and a secondary button. `PinPopup.tsx` holds the copy.
- **Pin popup, Place line:** The `place` prop adds a line between the recorded date and the address box. The loaded state only draws it. The name is a `TextLink` with `onOpen`, and `type.body` text without it. The span follows in `type.small`, `--ink-3`, on one baseline. A phone draws the name as plain text, and a Place with no name has no line there. `PinPopup.tsx` holds the copy of a Place with no name.
- **Pin popup, inferred Place:** The frame of the Pin popup, with no chain. A `type.body` line gives the Pin that gave the Place; `app/components/overlays/PinPopup.tsx` holds its copy. Under it, a desktop popup has a `TextLink` to the edit form. It has no add button and no edit link. A phone shows the line as plain text and has no link.
- **Pin popup, phone:** A phone shows the popup in the Map date sheet, under the slider and a 1px `--line` rule. A `type.small` line in `--ink-3` ends it with the look-up-only note. `PinPopup.tsx` holds the copy.
- **Pin popup, loading and failed:** The event type and both date lines show. While loading, a 180px bar replaces the name and a 216px bar replaces the address, each 20px high in `--line`. If the details fail, an error Alert replaces the address. A secondary "Try again" replaces the other buttons. `PinPopup.tsx` holds the copy of the failed state.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `address` | `string` | no | The address as recorded; the loaded state shows it, and an empty one reads as no address. |
| `chain` | `ReactNode` | no | The jurisdiction rows, after the address box in each form. The failed state draws none. |
| `event` | `"other" \| "baptism" \| "birth" \| "burial" \| "death" \| "divorce" \| "land" \| "marriage" \| "occupation" \| "residence"` | yes | The Event type of the Pin. |
| `form` | `"inline" \| "floating" \| "sheet"` | no | A floating popup on a desktop; a sheet region on a phone; `inline` fills the details of the date sheet. |
| `inferred` | `{ from?: string; onGive?: () => void; }` | no | The Place is inferred from another Pin (PIN-10): the loaded state draws "Place inferred from {from}" in place of the Place line, and no chain. `onGive` adds "Give a place" to the floating popup. With no `from` (the Pins do not hold the Pin that gave the Place), the popup draws no line. |
| `name` | `string` | no | The Person's name; the loaded state shows it. |
| `onAddHere` | `(() => void)` | no | "Add a pin here" in the floating popup calls it. |
| `onClose` | `(() => void)` | no | Called by Close and by Esc inside the floating popup. |
| `onEdit` | `(() => void)` | no | "Edit" in the floating popup calls it. |
| `onName` | `(() => void)` | no | The name in the floating and inline forms is a link that calls it: the Person panel or sheet opens (EXP-05). |
| `onRetry` | `(() => void)` | no | Called by "Try again" in the failed state. |
| `place` | `PinPlace` | no | The Place line, between the dates and the address box. Only the loaded state draws it. |
| `reading` | `string` | yes | The reading of the date, such as "From 1890 to 1905". |
| `recorded` | `string` | yes | The date as recorded, such as "FROM 1890 TO 1905". |
| `state` | `"failed" \| "loaded" \| "loading"` | yes | Loading and failed show the event type and both date lines only. |
