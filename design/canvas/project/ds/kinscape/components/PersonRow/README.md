One row of the people list, and one link to edit the Person.

## Design

- **Person row:** the whole row is a link to edit. Grid: name, a 216px Dates column, then an Arrow link label "Edit". Minimum height `size.row-l`. The name is "Surname, Given names" in `type.title`. A `type.small` line shows the maiden name and the matched spelling variant only when needed. The dates are one `type.mono-caption` line. `actions/dates.ts` holds the copy of both lines. An optional "Relationships" text link sits after the row link, and an optional "Pins" text link follows it. The phone form has no row link: its "Pins" link sits at the end of the row. Hover: `--surface-2` fill. Pressed: `--segment` fill and a `--brand-pressed` "Edit". Focus: the ring.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `born` | `string` | yes | Short text of the birth date, such as "bef. 1840". |
| `bornReading` | `string` | yes | Full reading of the birth date, such as "Before 1840". |
| `deceased` | `boolean` | no | Marked deceased. |
| `died` | `string` | yes |  |
| `diedReading` | `string` | yes |  |
| `form` | `"phone"` | no | `phone`: a row with no edit link. |
| `givenNames` | `string` | yes |  |
| `href` | `string` | yes |  |
| `maidenName` | `string` | no |  |
| `matchedVariant` | `string` | no | A spelling variant that matched the filter when the name did not. |
| `pinsHref` | `string` | no | Adds a "Pins" link: after "Relationships" on a desktop, at the end of the row on a phone. |
| `relationshipsHref` | `string` | no | Adds a "Relationships" link beside the edit link. |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
| `surname` | `string` | yes |  |

The other attributes of its HTML element go to the element.
