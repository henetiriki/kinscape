The ocean group (PIN-10): one pill, "No known place · {count}", for the Unmapped pins on the Map date.

## Design

- **Ocean group marker:** A `--pin` pill in `type.label`, white, on a 44px target. It is 32px high, with 12px padding and a 2px white edge. Hover: 36px high and the Pin halo. Pressed: 28px high and the halo. Focus: the ring. Selected: the Pin ring, while its list is open.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `count` | `number` | yes |  |
| `onClick` | `(() => void)` | no |  |
| `selected` | `boolean` | no |  |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
