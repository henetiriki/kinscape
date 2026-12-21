The Pins of one Place, spread around it (PIN-06).

## Design

- **Fan of Pins:** Hover or a first tap on a marker that does not zoom in spreads the Pins in rings, from below the Place, clockwise in date order. `PinFan.tsx` holds its name.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | no |  |
| `looks` | `Partial<Record<string, ControlState>>` | no |  |
| `onOpen` | `((id: string) => void)` | no | A click on a Pin, with its id. |
| `pins` | `FanPin[]` | yes |  |
