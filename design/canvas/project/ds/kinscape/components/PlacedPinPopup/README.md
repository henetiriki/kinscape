The floating popup at a map point, in pixels from the corner of the overlay area.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `address` | `string` | no | The address as recorded; the loaded state shows it, and an empty one reads as no address. |
| `chain` | `ReactNode` | no | The jurisdiction rows, after the address box in each form. The failed state draws none. |
| `event` | `"other" \| "baptism" \| "birth" \| "burial" \| "death" \| "divorce" \| "land" \| "marriage" \| "occupation" \| "residence"` | yes | The Event type of the Pin. |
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
| `x` | `number` | yes |  |
| `y` | `number` | yes |  |
