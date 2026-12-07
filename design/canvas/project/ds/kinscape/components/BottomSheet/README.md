The phone's non-modal date sheet: the map stays usable behind it.

## Design

- **Phone date sheet:** a non-modal bottom sheet, 128px collapsed and 432px expanded, with a grabber ("Expand the sheet") centred on the top edge. Collapsed: the stepper around the date field and a round Play, 8px after Forward. Expanded adds the slider, labelled 1652 and Today only. No precision, speed, Jump to or hints.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | yes |  |
| `expanded` | `boolean` | yes |  |
| `onExpandedChange` | `(expanded: boolean) => void` | yes |  |
