The map's search.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `account` | `ReactNode` | no | The pill's trailing slot: the Avatar. |
| `defaultOpen` | `boolean` | no | Starts the list open, as a card shows it. |
| `empty` | `string` | no |  |
| `form` | `"bar" \| "pill"` | yes |  |
| `onPick` | `((row: ResultRow) => void)` | no |  |
| `results` | `import("@ks/app/components/overlays/types").ResultGroup[]` | no |  |

It takes one of these forms. Required props: `empty`, `form`, `onPick`, `results`; or `form`.

The other attributes of its HTML element go to the element.
