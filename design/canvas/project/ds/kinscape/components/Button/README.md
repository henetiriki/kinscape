An action: primary for the one main action in a view, secondary for the rest.

## Design

- **Buttons:** by height. L 48 (sign-in, full width): `type.control`. M 40: `type.control`, padding 16. S 28: `type.control-small`, padding 16. XS 28: `type.control-small`, padding 12. An M Button with `wrap` fits a container narrower than itself: the label wraps and the height grows from 40 (padding 8 above and below).
- **Primary button:** `--brand` fill, white text.
- **Secondary button:** white, 1px `--line-strong` border, `--ink` text.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `busy` | `string` | no | The busy text. While set, the Button shows a spinner and it, and is disabled. |
| `children` | `ReactNode` | no |  |
| `disabled` | `boolean` | no |  |
| `full` | `boolean` | no | Fills the width of its container. |
| `href` | `string` | no |  |
| `icon` | `"menu" \| "search" \| "alert" \| "back" \| "chevronDown" \| "close" \| "cloudOff" \| "copy" \| "document" \| "done" \| "error" \| "export" \| "eye" \| "eyeOff" \| "fit" \| "forward" \| "info" \| "layers" \| "people" \| "place" \| "play" \| "signOut" \| "spinner" \| "success" \| "warning" \| "zoomIn" \| "zoomOut"` | no | A leading icon, or the only content of an icon-only Button. |
| `label` | `string` | no |  |
| `round` | `boolean` | no | Fully round, as Play. |
| `size` | `"s" \| "l" \| "m" \| "xs"` | no | Heights 48, 40, 28 and 28. |
| `state` | `"active" \| "focus" \| "hover"` | no |  |
| `variant` | `"primary" \| "secondary"` | no |  |
| `wrap` | `boolean` | no | Lets the label wrap when the container is narrower than the Button, as at 200% text. The height grows from that of size m. |

It takes one of these forms. Required props: `children`, `href`; or `children`; or `href`, `icon`, `label`; or `icon`, `label`.

The other attributes of its HTML element go to the element.
