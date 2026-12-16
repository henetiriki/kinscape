The left panel of the map for one Person: the name, the life dates and Close, over the list of Pins that scrolls (EXP-05).

## Design

- **Person panel:** The panel takes the left slot of the desktop map in place of the Layers and Filters tabs. The header holds the name as "Given names Surname" in `type.h3`, the life dates as the Person row draws them, and a Close icon button. The Pin rows follow in date order. A phone shows the same list in a modal `Sheet`. The sheet has the name as its title, the life dates as its subtitle and no "Edit" link.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `onClose` | `() => void` | yes |  |
| `onEdit` | `((pin: ListedPin) => void)` | no |  |
| `onSelect` | `(pin: ListedPin) => void` | yes |  |
| `view` | `PersonPanelView` | yes |  |
| `years` | `number` | yes |  |
