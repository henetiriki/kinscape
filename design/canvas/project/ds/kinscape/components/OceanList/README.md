The list of the Unmapped pins that the ocean group counts (PIN-10).

## Design

- **Ocean list:** The frame of the Pin popup, `popup-gap` right of the edge of the group, with its pointer on the left edge. It ends above the date dock. A tall list moves up, then its rows scroll under the heading. The heading is `type.h3`, with Close. A row has a `--line` rule above it and 12px padding. Line 1 is the Person as a `TextLink` and, on a desktop, the `TextLink` of the inferred popup at the end. Then come the lines of a Pin row. A phone shows the list in the Map date sheet. `OceanList.tsx` holds the copy.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `form` | `"inline" \| "floating"` | no |  |
| `locked` | `boolean` | no |  |
| `onClose` | `(() => void)` | no |  |
| `rows` | `OceanRow[]` | yes |  |
