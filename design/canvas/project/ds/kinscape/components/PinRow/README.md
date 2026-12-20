One Pin of the Person panel (EXP-05).

## Design

- **Pin row:** A row shows the Event glyph and the event type in an overline. Under it are the date reading in `type.title` and the recorded date in `type.mono-caption`. The Place name follows if the Place has one. The chain rows over the span of the Pin come last. A row shows no address. On a desktop row, "Edit" ends the overline line. Hover: `--surface-2` fill. Pressed: `--segment` fill. Focus: the ring. The row has `--space-inset-s` padding, `--space-gap-xs` gaps and a `--radius-control` corner. The glyph is `--size-icon-s` in `--pin`. `PinRow.tsx` holds the button name and the hidden edit text.
- **Pin row, not on the map:** One `type.small` line in `--ink-3`. The row is not a button. A Pin before 1652 or outside the map has this line in place of the chain rows. A Pin outside the life of the Person has the chain rows over its date after the line. `PinRow.tsx` holds the three lines.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `giver` | `Giver` | no |  |
| `onEdit` | `((pin: RowPin) => void)` | no |  |
| `onSelect` | `((pin: RowPin) => void)` | no |  |
| `pin` | `RowPin` | yes |  |
| `reason` | `"before-map" \| "outside-life" \| "outside-map"` | no |  |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
