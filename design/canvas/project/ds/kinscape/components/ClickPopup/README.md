The popup of a click on empty map (PIN-01), at a map point in pixels from the corner of the overlay area, with the point drawn as a dot.

## Design

- **Click popup:** It has the frame of the Pin popup and sits `popup-gap` left of the point. An overline and the coordinates in `type.mono-caption` sit over the point. A Close icon button sits 8px up and right. A `small` line and a primary button end it. `ClickPopup.tsx` holds the copy. The popup is at least 124px high, so the pointer clears the bottom corner. The point shows as a 12px dot in `--brand` with a 2px `--surface` edge. The chain rows sit under the coordinates.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `chain` | `ReactNode` | no | The jurisdiction rows, after the coordinates and before the hint. With none, the popup draws no node. |
| `onAdd` | `(point: ClickPoint) => void` | yes | Called by "Add a pin here" with the point. |
| `onClose` | `(() => void)` | no | Called by Close and by Esc inside the popup. |
| `point` | `ClickPoint` | yes |  |
| `x` | `number` | yes |  |
| `y` | `number` | yes |  |
