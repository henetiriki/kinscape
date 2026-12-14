One Pin of the Person panel (EXP-05).

## Design

- **Pin row:** A row shows the Event glyph and the event type in an overline. Under it are the date reading in `type.title` and the recorded date in `type.mono-caption`. The Place name follows if the Place has one. The chain rows over the span of the Pin come last. A row shows no address. A desktop row has "Edit" ending the overline line. Hover: `--surface-2` fill. Pressed: `--segment` fill. Focus: the ring. The row has `--space-inset-s` padding, `--space-gap-xs` gaps and a `--radius-control` corner. The glyph is `--size-icon-s` in `--pin`. The button has the name "Birth, about 1850", and its description holds the Place and the chain. "Edit" has the same words as hidden text. A phone row has no "Edit".
- **Pin row, not on the map:** One `type.small` line in `--ink-3`. The row is not a button. Before 1652: "Not on the map: it starts in 1652." Outside the map: "Not on the map: this place is outside it." Each of these lines replaces the chain rows. Outside the life of the Person: "Not on the map: its date is outside the person's life." The chain rows over the date of the Pin follow that line.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `onEdit` | `((pin: ListedPin) => void)` | no |  |
| `onSelect` | `((pin: ListedPin) => void)` | no |  |
| `pin` | `ListedPin` | yes |  |
| `reason` | `"before-map" \| "outside-life" \| "outside-map"` | no |  |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
