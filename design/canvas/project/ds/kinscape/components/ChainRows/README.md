The Polities that hold a point on the Map date, one name per row.

## Design

- **Chain rows:** Each row shows a polity name in `type.title`, with no level label. Rows sit `space-gap-xs` apart. A range adds the first and last day in `type.small` under the name: "Transvaal, 1 January 1990 – 26 April 1994". A part with no boundary is a row "No boundary known" with its days. With no polity on the date, one `type.small` line says "No boundary known on this date". A 216px `LoadingBar` replaces the rows while they load. `ClickPopup` and `PinPopup` take them in the `chain` slot. `ChainRows` draws them.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `rows` | `"loading" \| readonly { name: string; }[]` | yes |  |
