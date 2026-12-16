The Polities that hold a point on the Map date, one name per row.

## Design

- **Chain rows:** Each row shows a polity name in `type.title`, with no level label. Rows sit `space-gap-xs` apart. A range adds the first and last day in `type.small` under the name. `ChainRows.tsx` and `chain.mts` hold the copy of a part with no boundary and of an empty chain. A 216px `LoadingBar` replaces the rows while they load. `ClickPopup` and `PinPopup` take `ChainRows` in the `chain` slot.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `rows` | `"loading" \| readonly { days?: string; name: string; }[]` | yes |  |
