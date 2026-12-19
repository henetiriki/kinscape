The modal sheet of a phone for one Person (EXP-05, NFR-05): the same rows as the panel, with no "Edit".

## Design

- **Person panel:** The panel takes the left slot of the desktop map in place of the Layers and Filters tabs. The header holds the name as "Given names Surname" in `type.h3`, the life dates as the Person row draws them, and a Close icon button. The Pin rows follow in date order. A phone shows the same list in a modal `Sheet`. The sheet has the name as its title, the life dates as its subtitle and no "Edit" link.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `onClose` | `() => void` | yes |  |
| `onSelect` | `(pin: ListedPin) => void` | yes |  |
| `open` | `boolean` | yes |  |
| `view` | `PersonPanelView` | yes |  |
| `years` | `number` | yes |  |
