One marker for Pins that overlap (PIN-06, EXP-08).

## Design

- **Count marker:** A `--pin` circle with the count marks Pins that overlap on the Map date: Pins closer than 40px, or Pins at one Place. For some markers, a press moves the map closer, to the first split of the group. Hover then shows only the hover look. The name of such a marker is "{count} Pins, zoom in". A marker at the closest zoom, or of one Place, spreads its Pins in a fan, and its name is "{count} Pins". `CountMarker.tsx` holds its name.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `count` | `number` | yes |  |
| `selected` | `boolean` | no |  |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
| `zoom` | `boolean` | no |  |

The other attributes of its HTML element go to the element.
