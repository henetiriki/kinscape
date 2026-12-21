One marker for Pins that overlap (PIN-06, EXP-08).

## Design

- **Count marker:** A `--pin` circle with the count marks Pins that would overlap on the Map date: Pins closer than 40px, or Pins at one Place. A press on a marker that can zoom in zooms the map to the first split of its group. Hover then shows only the hover look. Its name is "{count} Pins, zoom in". A marker at the closest zoom, or of one Place, fans out its Pins, and its name is "{count} Pins". `CountMarker.tsx` holds its name.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `count` | `number` | yes |  |
| `selected` | `boolean` | no |  |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
| `zoom` | `boolean` | no |  |

The other attributes of its HTML element go to the element.
