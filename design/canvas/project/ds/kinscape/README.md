# KinScape design

## Brand

- The icon is `app/icon0.svg`: a white tree on forest green, with a 25% corner radius. Never recolour it.
- Wordmark: the icon, then "KinScape" in Bricolage Grotesque 700.
- Tagline: "Borders move. Places don't."

## Fonts

| Font                | Weights                           | Used for                                                |
| ------------------- | --------------------------------- | ------------------------------------------------------- |
| Bricolage Grotesque | 700                               | Wordmark, page titles, the place name in a popup        |
| Public Sans         | 400, 500, 600, italic 400 and 500 | All UI text and every map label                         |
| JetBrains Mono      | 400, 500                          | Dates, coordinates, keyboard hints, code. Ligatures off |

Components set these styles with `<Text variant>` (`app/components/foundation/Text.tsx`). The Text component card shows them.

All three are OFL fonts. The app and the snapshots load the same `@fontsource` files, pinned in `package-lock.json`. Map labels need Public Sans Regular, SemiBold and Italic as glyph PBFs too (see Map style).

| Style                           | Font · size / line · weight                | Used for                           |
| ------------------------------- | ------------------------------------------ | ---------------------------------- |
| Display (`display`)             | Bricolage 49 / 60 · 700 · tracking −0.02em | Sign-in headline                   |
| H1 (`h1`)                       | Bricolage 39 / 48 · 700 · −0.02em          | Page title; 31 / 40 on a phone     |
| H2 (`h2`)                       | Bricolage 25 / 32 · 700                    | Dialog and section titles          |
| H3 (`h3`)                       | Bricolage 20 / 24 · 700                    | Place name in a popup, cards       |
| Title (`title`)                 | Public Sans 16 / 24 · 600                  | Notice titles, row titles          |
| Body (`body`)                   | Public Sans 16 / 24 · 400                  | Panels, popups, sign-in, fields    |
| Label (`label`)                 | Public Sans 13 / 20 · 600                  | Field labels, layer rows           |
| Small (`small`)                 | Public Sans 13 / 20 · 400, `--ink-3`       | Helper text, footnotes             |
| Credits (`credits`)             | Public Sans 11 / 16 · 400, `--credits`     | Credits line and scale bar         |
| Overline (`overline`)           | Public Sans 11 / 16 · 600, caps, 0.1em     | Section headings, layer groups     |
| Control (`control`)             | Public Sans 16 / 24 · 600                  | 48px and 40px buttons, controls    |
| Control small (`control-small`) | Public Sans 13 / 20 · 600                  | 28px buttons                       |
| Chip (`chip`)                   | Public Sans 13 / 20 · 600                  | Chip that is on                    |
| Chip off (`chip-off`)           | Public Sans 13 / 20 · 400                  | Chip that is off                   |
| Link (`link`)                   | Public Sans 16 / 24 · 500                  | Links in running text              |
| Link small (`link-small`)       | Public Sans 13 / 20 · 500                  | Links in helper text and footnotes |
| Mono title (`mono-title`)       | JetBrains Mono 20 / 32 · 500               | Map date field                     |
| Mono (`mono`)                   | JetBrains Mono 16 / 24 · 400               | Fuzzy date field                   |
| Mono caption (`mono-caption`)   | JetBrains Mono 13 / 20 · 400               | Dates and coordinates in lists     |

A size is 16px × 1.25ⁿ, rounded to a pixel, and at least 11px. A line height is the size × 1.25 for a heading role and × 1.5 for each other role, rounded to the nearest multiple of 4px. A halfway value takes the larger multiple. Keep running text under 68 characters a line.

## Colours

`design/kinscape.tokens.json` holds every value (colours, type, spacing, radii, shadows, focus, motion and the map). The app reads the tokens as CSS custom properties. Colours are `--brand` and `--ink-3`; other groups keep their group name (`--radius-panel`). Use a token, never its value. The usage text of a colour token in the design system gives its role and its contrast ratio. The `$description` of each token says where it is used.

Text colours pass 4.5:1 on `--surface` and `--surface-2`. Each system text colour passes on its own background. Field borders, system borders and icons, and the focus ring pass 3:1. Colour never carries meaning alone: event types have shapes, the map hatches contested claims and dashes approximate borders (NFR-06).

## Layout

- Desktop first. The map fills the window and everything else floats on it with a 24px gutter.
- Desktop: search bar top left. The Layers / Filters panel sits below it, 304px wide. The date dock runs along the bottom, right of the panel. Account and zoom controls are top right. The credits line sits under the dock.
- Phone: search pill on top, a layers button under it (beside it on a phone on its side, `breakpoint.landscape`), and a bottom sheet. When collapsed, the sheet holds only the date stepper and Play. When the user taps the map, the sheet opens with the look-up result. A user cannot edit on a phone.
- Sizes, offsets and stacking come from the `layout`, `breakpoint` and `z` tokens in `design/kinscape.tokens.json`.
- `MapLayout` places the search, action, account, zoom, panel, dock, credits and overlay slots from those tokens. On a phone only, it also places a Layers button. Its overlay area runs from `dock-left` to the gutter and from `furniture-top` to the dock's top. The overlay slot always renders. A popup sits left of its map point (`popup-gap`, `popup-point-y`), with the pointer on its right edge.
- A notice centres in the free map area, not the window.
- `SignInLayout` places the sign-in hero and form from `layout.sign-in`. On desktop the hero is left, and the form pane is at least 432 wide with a form of at most 360. On a phone, a 180px hero with the wordmark over it comes first, then the form. `SignInHero`'s coast and border lines are a hand-drawn sketch, traced from no dataset (NFR-08).
- `ColumnLayout` frames the People screens: a header, one centred column that scrolls and an optional action bar. `column` sets the width, gap and padding. `list`, `detail` and `form` are `layout.content-width` wide.
- `MapShell` measures the overlay slot and passes it to MapLibre as `padding`, so the map centres in the space the panel and dock leave.

## Shape and depth

The `$description` of each `radius` and `shadow` token says where it goes.

| Token    | Value                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rounding | Steps of 4, 8, 12 and 16px, plus full for pills and circles. A part inside another takes the outer rounding minus the gap, as a `calc()`                |
| Spacing  | Steps of 4, 8, 12 and 16px, then ×√2 on the 4px grid: 24, 32, 44, 64, 92. 16–24 inside panels, 24 between floating elements on desktop                  |
| Touch    | Targets at least 44px. Controls are 28, 40 and 48px tall (small, medium, large). Each under 44px has a 44px hit area                                    |
| Focus    | 2px `--focus-ring` outline, 4px offset, on `:focus-visible` only. Fields: see Text field                                                                |
| Icons    | 24px grid, 2px stroke, round caps and joins, `currentColor`. Draw at 16, 20 or 24px: `size.icon-s`, `-m` and `-l`. An icon-only button carries the name |

## Motion

`design/kinscape.tokens.json` holds the durations. Each token is a `motion` token.

| Token           | Use                                                                     |
| --------------- | ----------------------------------------------------------------------- |
| `press`         | Hover, press: colour and border only                                    |
| `popup`         | Popups, menus: fade and 4px rise                                        |
| `sheet`         | Phone sheet: slides; follows the finger while dragged                   |
| `read`          | A wait, not a step: a success Toast and the date notice leave after 4 s |
| `spin`          | One turn of the busy spinner of a Button, with no easing curve          |
| `easing`        | The curve of each motion: write it after the duration                   |
| `press-offset`  | Button press: 1px down                                                  |
| `rise-offset`   | Toast: starts 4px low and rises                                         |
| `autofill-hold` | Field autofill: holds the field colour. Not a UI motion                 |

A map date change redraws at once. Do not animate it. Do not show a loader (NFR-01).

Under `prefers-reduced-motion`, drop every transition except a colour change. Make Play step with no easing curve.

## Components

- **Buttons:** by height. L 48 (sign-in, full width): `type.control`. M 40: `type.control`, padding 16. S 28: `type.control-small`, padding 16. XS 28: `type.control-small`, padding 12.
- **Primary button:** `--brand` fill, white text.
- **Secondary button:** white, 1px `--line-strong` border, `--ink` text. With an `href`, a button is a plain link with the same look and states.
- **Icon button:** raised variant: 48px, `--radius-panel`, `--shadow-raised`, no border. Same states as the plain one.
- **Text link:** with `onClick` and no `href`, it is a button with the same look.
- **Page header:** a 64px white bar (60px on a phone) with a bottom `--line` border. It holds the Wordmark (icon only on a phone), a divider, the back link and the Avatar at the right.
- **Back link:** a 44px link with the back icon and the name of the page above. It takes its hover, focus and pressed looks from the icon button.
- **Action bar:** a 72px white bar fixed to the bottom of the window, with a top `--line` border. It holds the primary button, then the secondary one. On a phone it adds the safe area of the device below the 72px.
- **Google sign-in (proposed):** not in the requirements yet. It goes under "Sign in", after an "or" divider. White, 1px `--google-border` border, `--google-text` text, "Continue with Google". Use Google's own button or the official "G" mark, never a redrawn one. The dashed box in the JPG marks the spot. If Google sign-in is off, hide the button and the divider.
- **Text field:** M 40px and L 48px (sign-in) with `type.body`; 1px `--field-border`, `radius.control`. Hover: `--ink-3` border. Focus: 2px `--brand` border, no outline. Error: see Feedback and validation. Clear the password after a failed sign-in.
- **Select field:** the box of the Text field with a native select and a drawn chevron. Error: the look of the Text field, with the icon 8px after the chevron.
- **Long text field:** a label, a textarea and a helper. 1px `--field-border`, `radius.control`, padding 8 12, `type.body`. It resizes up and down only, scrolls long content inside, and takes a `maxLength`. Hover: `--ink-3` border. Focus: 2px `--brand` border. Error: the look of the Text field, with the icon at the top right and the message in place of the helper.
- **Fuzzy date field:** a label, a 40px input and one line under it, in `type.mono`, ligatures off. 1px `--field-border`, `radius.control`. Hover, focus and error follow the Text field. The line shows the helper, the reading or the error: see Fuzzy date field.
- **Person field:** a Text field that picks one Person. The panel is 304px wide, so the field is 264px. A Picker row needs more than the 264px field, so the list is a popover 512px wide. It opens 4px under the field, on its left edge, over the map. It shows at most three rows and scrolls past them. A row that matches a spelling variant shows it. If no Person matches, a 264px notice shows "No one matches “{text}”" and the line "Check the spelling, or add the person to the Tree first." The focus stays in the text box. Down and Up move through the rows, Enter picks one and Esc closes the list. When the user types after a pick, the pick clears. A press outside the field and the list closes it too. The error "Choose a person." follows the Text field.
- **Add a pin button:** the primary Button, 40px high, named "Add a pin". It has the default, hover, focus and pressed looks. A desktop map shows it at the top right, 12px left of the account control and level with it. It opens the empty panel. A phone has no such button.
- **Arrow link:** a text and the forward icon (16px, 4px gap) in `type.link`, with no underline. With an `href` it is a link: hover `--brand-hover`, pressed `--brand-pressed`, focus the ring. Without one it is a label for a row that is one link, and it turns `--brand-pressed` while that link is pressed.
- **Person row:** the whole row is a link to edit. Grid: name, a 216px Dates column, then an Arrow link label "Edit". Minimum height `size.row-l`. The name is "Surname, Given names" in `type.title`. A `type.small` line shows "née {maiden}" and "Matches the spelling “{variant}”" only when needed. The dates are one `type.mono-caption` line: "1889 – 1932", "1889 –", "? – 1932", "1889 – ?" or "? – ?". A missing death date reads "?" only when the Person is marked deceased. A screen reader skips the line and hears the dates in words. An optional "Relationships" text link sits after the row link. Hover: `--surface-2` fill. Pressed: `--segment` fill and a `--brand-pressed` "Edit". Focus: the ring.
- **Relationship row:** the other Person's name, the Person row's line of dates, and an Arrow link "Edit". A parent or child row adds a `type.small` subtype: Biological, Adoptive or Step. A spouse row adds a second `type.mono-caption` line: "Mar. 1875, div. 1890", "Mar. 1875" or "Div. 1890". It has no remove control and no phone form.
- **Picker row:** the whole row is a button that picks the Person. It shows the name, the same note as the Person row and the same line of dates. It has the Person row's default, hover, focus and pressed states. It has no phone form.
- **Place row:** one button that picks a Place: the name in `type.title`, an optional "also {name}" in `type.small` and `--ink-3`, and a `type.small` line. It has the states of the Picker row.
- **Search results:** a floating listbox. Each group has an `h3` heading in `type.overline` and `--ink-3`, then Picker rows or Place rows. The active row has the hover look. The list omits empty groups. A group can end in a "more" line. With no rows, the list shows only "No people or places match". Both lines are `type.small` status lines in `--ink-3`. The caller sets the width. It hangs 4px under the Search bar, on its left edge.
- **Segmented control** (date precision, play speed): a `--segment` track; the selected segment is white with a small shadow.
- **Chips** (event type filters): 28px pills. On: `--brand` border, `--brand-tint` fill. Off: `--line-strong` border, white.
- **Tabs** (Layers / Filters): the selected tab gets `--brand-tint`. A count badge in `--brand` shows active filters.
- **Layer rows:** a checkbox (accent `--brand`), the name in `type.label`, a one-line description in `--ink-3`. The description gives live facts, such as how many Pins the map shows on the date.
- **Event window field:** a name, a description, a Segmented control of 0, 1, 5, 10 and 25, and "yrs". It ends the Pins group.
- **Date dock:** step back, a typed date field, step forward, Year / Month / Day, a contested-claims note and Play with 1, 5 or 10 yr/s. Under that is the 1652–today slider with epoch ticks and the contested years hatched. The thumb snaps to each step at the chosen precision. The date field is the only date readout. Then "Jump to" epoch buttons and keyboard hints.
- **Phone date sheet:** a non-modal bottom sheet, 128px collapsed and 432px expanded, with a grabber ("Expand the sheet") centred on the top edge. Collapsed: the stepper around the date field and a round Play, 8px after Forward. Expanded adds the slider, labelled 1652 and Today only. No precision, speed, Jump to or hints.
- **Jurisdiction popup:** "On this spot in {year}", the place name valid on that date, coordinates in mono, then the jurisdiction chain as level / name rows, then pins at that spot.
- **Chain rows:** Each row shows a polity name in `type.title`, with no level label. Rows sit `space-gap-xs` apart. A range adds the first and last day in `type.small` under the name: "Transvaal, 1 January 1990 – 26 April 1994". A part with no boundary is a row "No boundary known" with its days. With no polity on the date, one `type.small` line says "No boundary known on this date". A 216px `LoadingBar` replaces the rows while they load. `ClickPopup` and `PinPopup` take `ChainRows` in the `chain` slot.
- **Person panel:** The panel takes the left slot of the desktop map in place of the Layers and Filters tabs. The header holds the name as "Given names Surname" in `type.h3`, the life dates as the Person row draws them, and a Close icon button. The Pin rows follow in date order. A phone shows the same list in a modal `Sheet`. The sheet has the name as its title, the life dates as its subtitle and no "Edit" link.
- **Person panel, states:** Loading: the header has a 180px `LoadingBar` in place of the name and no life dates, then three 216px bars. Failed: an error Alert "Couldn't load the pins" with "The pins didn't load.", and a secondary "Try again". No Pins: one line "{name} has no pins yet." Unknown Person: "This person isn't in the tree." and the Close icon button. A phone has no form of these states.
- **Pin row:** A row shows the Event glyph and the event type in an overline. Under it are the date reading in `type.title` and the recorded date in `type.mono-caption`. The Place name follows if the Place has one. The chain rows over the span of the Pin come last. A row shows no address. On a desktop row, "Edit" ends the overline line. Hover: `--surface-2` fill. Pressed: `--segment` fill. Focus: the ring. The row has `--space-inset-s` padding, `--space-gap-xs` gaps and a `--radius-control` corner. The glyph is `--size-icon-s` in `--pin`. The button has the name "Birth, about 1850", and its description holds the Place and the chain. "Edit" has the same words as hidden text. A phone row has no "Edit".
- **Pin row, not on the map:** One `type.small` line in `--ink-3`. The row is not a button. Before 1652: "Not on the map: it starts in 1652." Outside the map: "Not on the map: this place is outside it." Each of these lines replaces the chain rows. Outside the life of the Person: "Not on the map: its date is outside the person's life." The chain rows over the date of the Pin follow that line.
- **Pin popup, Person link:** The name in `type.h3` is a `TextLink`, on a desktop and on a phone.
- **People list, Pins link:** Each row has a "Pins" text link after "Relationships". On a phone it sits at the end of the row.
- **Count marker:** A `--pin` circle with the count marks a Place with two or more Pins on the Map date. Name: "3 Pins".
- **Fan of Pins:** Hover or a first tap spreads the Pins in rings, from below the Place, clockwise in date order. Name: "Birth, about 1850".
- **Pin popup:** A click on a Pin opens it. The popup is 304px wide and sits `pin-popup-gap` left of the Pin, with its pointer on the right edge. Near the top the popup stops at the free area, and the pointer still marks the Pin.
- **Pin popup, content:** The header holds the Event glyph in `--pin` and the event type in an overline. Under it are the Person's name in `type.h3` and a Close icon button, 8px up and right. Then come the date reading in `type.title` and the recorded date in `type.mono-caption`. A `--surface-2` box (radius `radius.control`, padding 12) holds the overline "Address as recorded" and the address. The chain rows follow that box. A desktop popup ends with a primary "Add a pin here" and a secondary "Edit".
- **Pin popup, Place line:** The `place` prop adds a line between the recorded date and the address box. The loaded state only draws it. The name is a `TextLink` with `onOpen`, and `type.body` text without it. The span follows in `type.small`, `--ink-3`, on one baseline. A Place with no name and an `onOpen` reads "Name this place" as a `TextLink`. With no name and no `onOpen`, or with no `place`, the popup has no line. A phone draws the name as plain text, and a Place with no name has no line there.
- **Place name field:** A `TextField` "Place name" above Coordinates. When the user types, it lists the "Places" group of the search results, up to 5 rows. While the user picks no row, the helper reads "A new Place named {text}". A pick keeps the text, fixes Coordinates and Precision, and shows "{kind} · {Polity}" as the helper. An edit of the text drops the pick. "Add a pin here" on a named Place shows the name as read-only text. On a Place with no name, the field is empty and editable, with the helper "Name this place". The Edit form shows the name of the Pin's Place in the editable field, with the list.
- **Place names dialog:** A `DialogPanel` "Place names". It holds a name row per name, "Add a name" as a secondary button, then Save and Cancel. A remove button removes its row at once. Cancel restores it. A Place with no name opens it with one empty row. Save marks each field that fails. A failed save shows the error `Alert` "Couldn't save the names". An old version shows an error `Alert` with "Reload". A changed row makes Cancel, Close and Esc ask "Leave without saving?".
- **Place name row:** A `TextField` "Name", a `FuzzyDateField` "From", a `FuzzyDateField` "To" and a `close` `IconButton` named "Remove {name}". From and To are `--size-date-field` wide.
- **Pin popup, phone:** A phone shows the popup in the Map date sheet, under the slider and a 1px `--line` rule. The popup has neither "Add a pin here" nor "Edit". A `type.small` line in `--ink-3` says "Look-up only on a phone. Add people and pins on a tablet or computer."
- **Phone tap:** A tap on empty map shows "Point on the map", the coordinates and the chain rows in the Map date sheet. It has no "Add a pin here" and ends with the note of the phone Pin popup. The head has a Close icon button. `PointDetails` draws it.
- **Pin popup, loading and failed:** The event type and both date lines show. While loading, a 180px bar replaces the name and a 216px bar replaces the address, each 20px high in `--line`, and both buttons are disabled. If the details fail, an error Alert "Couldn't load this Pin" with the text "The details didn't load." replaces the address. A secondary "Try again" replaces the other buttons.
- **Click popup:** A click on empty map opens it. It has the frame of the Pin popup and sits `popup-gap` left of the point. The overline "Point on the map" sits over the point in `type.mono-caption`: decimal degrees with 6 decimals, latitude first. A Close icon button sits 8px up and right. A `small` line says "The panel opens with this point filled in." A primary "Add a pin here" ends it. The popup is at least 124px high, so the pointer clears the bottom corner. The point shows as a 12px dot in `--brand` with a 2px `--surface` edge. Close and Esc close it. The chain rows sit under the coordinates and follow the Map date.
- **Notice card:** white card with the panel shadow, an icon, a `type.title` title and one line of help, plus up to two buttons. A button can be a link. It shows empty and loading states.
- **Banner:** `--ink` background, white text, the `floating` shadow, top centre of the map, with one action. For problems that don't block the map.
- **Menu:** white card, popup shadow, 44px rows with an icon.
- **Dialog:** centred over a `--scrim`, `radius.panel`, close button top right.
- **Alert:** 1px system border, system background and text, padding 12 16, gap 12, a filled 20px icon, a `type.label` title and one line in `type.small`.
- **Toast:** white, popup shadow, bottom centre above the dock. A success toast leaves after 4 seconds. An error toast stays and offers a retry. An info toast stays and has an `info` icon in `--info-border`.
- **Search messages:** info toasts: "{name} has no pins yet.", "{name} has no pins on the map.", "Your filters hide the pins of {name}."/"…at {place}." with "Clear filters", "No pins at {place} in {year}." with "Jump to {year}", "No pins at {place}."
- **Toast after a Pin save:** The toast reads "Pin saved. Transvaal" for one name, "Pin saved. 3 polities" for more names, and "Pin saved. No boundary known on its date" for none. It takes the `toast` slot.
- **Look up field:** A label, then a row of the Text field and a secondary M `Button` "Look up", 8px apart. Both are 40px high and align to the top, so a message under the field never moves the button. The field fills the row and is named "Address as recorded". The button is disabled while the address is empty. While busy it reads "Looking up…". The list or message sits under the row, at its full width.
- **Lookup results:** A floating surface named "Address matches" holds up to 5 Place rows. The first row is active. "No places match this address" is the `empty` line of `SearchResults`. If the lookup is not available, a warning `Alert` reads "Address lookup is not available now. Click the map or type coordinates." The form stays usable.
- **Lookup credit line:** The last child of the results surface, under a 1px `--line` rule. It reads "Search by Photon · © OpenStreetMap contributors" in `type.small` and `--ink-3`, with 8px above and below and 24px at the sides. It wraps. "OpenStreetMap" is a small `TextLink` to https://www.openstreetmap.org/copyright. It is not an option, so the arrow keys skip it. Only a list with rows ends with it.
- **Place not known:** A `CheckboxField` "Place not known" under the Place name field. When it is on, the form hides Place name, Look up, Coordinates and Precision, and keeps the address. On the edit form of a Pin with an inferred Place, its description reads "Shown at {Place} from your {event type} of {date reading}".
- **Inferred Pin:** The Pins layer draws a second image under the glyph: a ring of 13px radius, a 2px dashed `--pin` stroke with 14 dashes, and a 4.5px white halo. MapLibre cannot dash a circle paint. The date rule and the uncertainty halo stay. Selected adds the Pin ring outside the dashed ring.
- **Pin popup, inferred Place:** The frame of the Pin popup, with no chain. A `type.body` line reads "Place inferred from {fanPinName of the Pin that gave the Place}". Under it, a desktop popup has a "Give a place" `TextLink` that opens the edit form, named "Give a place, {event type}, {reading}". It has no "Add a pin here" and no "Edit". A phone shows the line as plain text and has no link.
- **Ocean group marker:** A 44px button with a `--pin` pill that reads "No known place · {n}" in `type.label`, white. Its name is "No known place · {n} Pins". The pill is 32px high, with 12px padding and a 2px white edge. Hover: 36px high and the Pin halo. Pressed: 28px high and the halo. Focus: the ring. Selected: the Pin ring, while its list is open. It sits at 16.5° east, 34.5° south. With no Unmapped pin on the Map date, the map draws none.
- **Ocean list:** The frame of the Pin popup, named "Pins with no known place", 24px left of the group. The heading is `type.h3`, with Close, and stays in place. The rows scroll under it past 456px. A row has a `--line` rule above it and 12px padding. Line 1 is the Person as a `TextLink` and, on a desktop, "Give a place" at the end. Then come the event type, the date reading and the recorded date. Rows sort by date, then by surname. A phone shows the list in the Map date sheet, with no link.
- **Pin row, no place:** A `PinRow` look with no chain. An inferred Place row keeps the Place name and adds a `type.small` line in `--ink-3`: "Place inferred from {fanPinName}". An Unmapped pin row has no Place name and reads "No known place: shown off the coast" in that line. A desktop row ends its overline line with "Edit". The states are those of `PinRow`.
- **Legend rows, no place:** "Inferred place" has a 32 × 24 swatch: the Pin disc of "Uncertain date" inside a dashed ring of 10.5px radius. "No known place" has a 32 × 16 `--pin` pill with a 2px white edge. Each row sits 12px from its text. A swatch is decoration.

Every control has the five states on its component card.

The states are default, hover, focus, pressed and disabled. A link Button has no disabled state. Buttons can be busy. A disabled Text link is plain text.

Hover darkens or tints. Pressed goes a step darker (`--brand-pressed`, or `--brand-tint` for secondary controls). Disabled uses `--ink-disabled` on `--line` or `--surface-2`. Toggles keep their "on" look after release. Nothing important appears only on hover.

## States

| State                | Design                                                                                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First load (NFR-02)  | Panel and date dock render at once from the URL. The map area shows a "Loading the map" card with a progress bar. For a date change, see Motion.          |
| No pins in the tree  | A notice card in the middle of the map. The map still works as an atlas. No add button until data entry is designed.                                                               |
| No pins on this date | A notice card at the top reads "No pins in {year}" and "Jump to {nearest year}". When filters are on, it also has "Clear filters". The Pins row reads "0 of N shown on this date". |
| Districts on         | Thin district lines under polity borders. Where coverage is partial, the Districts row says where (e.g. "On this date: Cape Colony only").                                         |
| Terrain failed       | A banner with Retry. Borders and pins keep working because they load up front.                                                                                                     |
| Account menu         | Signed-in email, People, Export all data (JSON and GeoJSON, NFR-04), Sources and attributions, Sign out, and the last backup time (Export: M3, backup time: M6).                   |
| Phone, collapsed     | Date stepper and Play only.                                                                                                                                                        |

## Feedback and validation

Errors block until fixed, warnings don't, success confirms something finished, and info explains something the app did. Each one has an icon and words. Where it goes:

- **A field's problem:** next to the field, in place of its helper text.
- **A problem with one part of the screen:** an alert in that part, such as a failed sign-in above the form.
- **The result of an action:** a toast.
- **A problem with the app:** a banner.

### Map date field

The DateField component card shows it. The field is 180px wide and accepts `1901`, `1901-06` or `1901-06-14`. The field pads single digits (`1901-6-4`).

1. Check on Enter or when focus leaves, never while the user types.
2. When the date is invalid, keep what was typed. Show a 2px `--error-border` and an error icon inside the field. Set `aria-invalid`. Link the message with `aria-describedby`.
3. In the dock, the message opens 12px above the dock's top edge and points at the field. It is 360px wide from the Back button. On a phone it is the sheet's full width and may cover the credits line. Everywhere else it goes below the field.
4. The map, slider and URL stay on the last good date, and the message names it.
5. Esc restores the last good date. The slider, step buttons and Jump to buttons also clear the error.
6. A good date gets no success styling: the map moving is the confirmation.

| Case                    | Message                                        | Fix offered              |
| ----------------------- | ---------------------------------------------- | ------------------------ |
| Wrong format            | Use 1901, 1901-06 or 1901-06-14.               |                          |
| Before 1652             | Dates run from 1652 to today.                  | Go to 1652               |
| After today             | That's after today.                            | Go to today              |
| Doesn't exist           | February 1901 has 28 days.                     | Go to the last valid day |
| No borders for the date | No borders are mapped for 1750 yet. (warning)  |                          |
| More precise than set   | Switched to month precision. (info, 4 seconds) |                          |

### Fuzzy date field

The FuzzyDateField component card shows it. It is a label, a 40px input and one line under the input. The input text is Mono M with ligatures off. On a phone it takes the size and line of Body L, 16 / 24.

1. The line is one `aria-live="polite"` slot. It shows the helper, "Reads as **{reading}**", or the error message.
2. The reading follows the typing. The error shows on Enter or when focus leaves, never while the user types.
3. An error keeps the text. It shows a 2px `--error-border` and an error icon inside the field. Set `aria-invalid` and link the message with `aria-describedby`.
4. Empty text shows the helper, not an error. A good date gets no success styling.
5. The `error` prop sets a form error. The slot shows the field's own error first.

### Loading bar

The LoadingBar card shows a 20px `--line` bar. The LoadingField card shows a label over one or two bars.

## Event glyphs

Each Event type is one 24 × 24 path. It uses `currentColor` (`--pin`) as its fill and is 1em square. The order below is the same everywhere.

| Event      | SVG                           |
| ---------- | ----------------------------- |
| Birth      | `kse-birth.svg`               |
| Baptism    | `kse-baptism-christening.svg` |
| Residence  | `kse-residence.svg`           |
| Marriage   | `kse-marriage.svg`            |
| Divorce    | `kse-divorce.svg`             |
| Death      | `kse-death.svg`               |
| Burial     | `kse-burial.svg`              |
| Land       | `kse-land.svg`                |
| Occupation | `kse-occupation.svg`          |
| Other      | `kse-other.svg`               |

On the map these are SDF icons in `--pin`, with a 2px white halo.

## Map style

Every map visual is something MapLibre GL can draw: flat fills, solid or dashed lines, one `fill-pattern` hatch, a hillshade layer, circles and SDF symbols. map-style.jpg shows the full layer stack. The map colours:

| Use                     | Value                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| Sea (background)        | `map.sea`                                                                                           |
| Land                    | `map.land`                                                                                          |
| Coastline               | `map.coastline`                                                                                     |
| Rivers                  | `map.river`, wider with zoom                                                                        |
| Polity border           | `map.border`; dashed when confidence is low                                                         |
| District border         | `map.district`                                                                                      |
| Changed border (MAP-11) | `map.changed` (`--brand`), fades out                                                                |
| Polity fills            | `map.polity`, keyed by Polity id; `default` for any other (muted tints of similar lightness)        |
| Contested hatch         | 45° stripes, 3px in 9px, `map.hatch`                                                                |
| Hillshade               | `map.hillshade`                                                                                     |
| Polity label            | Public Sans SemiBold, uppercase; `map.polity-label`; contested note in italic `map.contested-label` |
| Place label             | Public Sans Medium; `map.place-label`; dot `map.place-dot`                                          |
| Water and river labels  | Public Sans Italic; `map.water-label`, `map.river-label`; sizes in tokens                           |
| Context labels          | Public Sans Italic, uppercase, `map.context-label`                                                  |
| Quiet labels            | `map.muted-label`                                                                                   |
| Label halo              | `map.label-halo`, the land colour                                                                   |
| Pins                    | `map.pin`, with its `halo` ring; `map.pin.fuzzy-opacity` when the date is uncertain                 |
| Uncertainty halo        | `map.pin-halo`; radius steps 16, 22, 30 and 40 as the date grows less sure                          |
| Selected point          | `map.selected` (`--brand`)                                                                          |

Avoid what MapLibre can't do: shadows, glows or gradients on polygons, dashed circle outlines, and boxes behind labels. Anything you click or type into is HTML over the map.

Each paint and layout size in `features/map/` reads a `map` token. `lib/design/map-sizes.mts` fails a number literal in a key that `SIZE_KEY` matches. It also fails a literal in a zoom stop. A test file passes.

## Copy

- Use the requirements' Key concepts terms (Map date, Pin, Polity, Jurisdiction chain).
- Sentence case everywhere, except map labels for polities and context areas.
- Names on the map are the names valid on the map date (MAP-06).
- No sign-up wording. The sign-in page says whoever runs KinScape creates accounts.

## Using the controls on a canvas

The controls are on `window.KinScape`. After React 18, load `components/bundle.css`, then `components/bundle.js`. Mount a control with `<x-import component-from-global-scope="KinScape.Button">`.

