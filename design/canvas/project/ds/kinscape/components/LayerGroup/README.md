A heading and checkbox rows, named by the heading.

## Design

- **Layer rows:** a checkbox (accent `--brand`), the name in `type.label`, a one-line description in `--ink-3`. The description gives live facts, such as how many Pins the map shows on the date.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `end` | `ReactNode` | no | Drawn after the rows, inside the group. |
| `heading` | `string` | yes |  |
| `rows` | `LayerRow[]` | yes |  |
