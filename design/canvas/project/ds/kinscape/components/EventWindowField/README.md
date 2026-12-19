The years before and after a point event in which its Pin shows.

## Design

- **Event window field:** a name, a description, a Segmented control and the unit. `EventWindowField.tsx` holds the options and the unit. It ends the Pins group.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `onChange` | `(value: (typeof WINDOWS)[number]) => void` | yes |  |
| `value` | `0 \| 1 \| 5 \| 10 \| 25` | yes |  |
