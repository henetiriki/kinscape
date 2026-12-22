The Polities that hold a point on the Map date, one name per row.

## Design

- **Chain rows:** Each row shows a Polity name in `type.title`. The Polities that hold the point come first, and the country comes last. One `type.small` line under the name shows the Polity type, in sentence case. A range adds its first and last day to that line, after a " · ". Rows sit `space-gap-xs` apart. `ChainRows.tsx` and `chain.mts` hold the copy of a part with no boundary and of an empty chain. A 216px `LoadingBar` replaces the rows while they load. `ClickPopup` and `PinPopup` take `ChainRows` in the `chain` slot.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `rows` | `"loading" \| readonly { days?: string; name: string; type?: string; }[]` | yes |  |
