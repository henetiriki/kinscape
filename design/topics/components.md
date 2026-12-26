---
paths:
  - 'app/components/**'
  - 'features/*/components/**'
  - 'lib/ui/**'
  - 'app/**/page.tsx'
  - 'lib/design/states.mts'
  - 'lib/design/cards.mts'
---

# Components

## In the repo

`docs/architecture.md` has the component-folder rule. Import a component as `@ks/app/components/<folder>/<Name>`. These folders hold the shared components:

| Folder       | Holds                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundation` | Text, Icon, Surface, Divider, focus, Avatar, Wordmark, PageHeader                                                                              |
| `actions`    | Button, IconButton, TextLink, ArrowLink, PersonRow, RelationshipRow, PickerRow, Chip, ChipGroup, Segmented, Tabs, KeyHint, ActionBar, DateText |
| `forms`      | TextField, TextAreaField, SelectField, TokenField, Checkbox, CheckboxField                                                                     |
| `feedback`   | Alert, Banner, Toast, NoticeCard, ProgressBar, LoadingBar, LoadingField, Callout                                                               |
| `overlays`   | Modal, Dialog, Sheet, BottomSheet, Menu, Popup, PinPopup, ClickPopup, ChainRows, PlaceRow, SearchResults, LookupCredit, PlacedAt               |
| `layout`     | ColumnLayout, SignInLayout, MapLayout                                                                                                          |
| `auth`       | What only sign-in uses: SignInHero, SignInForm                                                                                                 |

The design system also holds components from `features/map/components/`, `features/people/components/` and `lib/ui/`.

**Page rule.** A screen's Spec names the components it needs and lists any that are missing under **Flagged concerns**. If other pages reuse a part, or it has states of its own, make it a component. Never build it inside a page.

- Before you build Google sign-in, file an Intent issue.
- A media query can't read a variable, so `npm run tokens` writes each marked `@media` condition from `breakpoint`, and `breakpoints.test.ts` checks it.

## Components

- **Buttons:** by height. L 48 (sign-in, full width): `type.control`. M 40: `type.control`, padding 16. S 28: `type.control-small`, padding 16. XS 28: `type.control-small`, padding 12. An M Button with `wrap` fits a container narrower than itself: the label wraps and the height grows from 40 (padding 8 above and below).
- **Primary button:** `--brand` fill, white text.
- **Secondary button:** white, 1px `--line-strong` border, `--ink` text.
- **Icon button:** raised variant: 48px, `--radius-panel`, `--shadow-raised`, no border. Same states as the plain one.
- **Text link:** with `onClick` and no `href`, it is a button with the same look.
- **Page header:** a 64px white bar (60px on a phone) with a bottom `--line` border. It holds the Wordmark, a divider, the back link and the Avatar at the right. On a phone the Wordmark shows only its icon, and the divider is hidden.
- **Back link:** a 44px link with the back icon and the name of the page above. It takes its hover, focus and pressed looks from the icon button.
- **Action bar:** a 72px white bar fixed to the bottom of the window, with a top `--line` border. It holds the primary button, then the secondary one. On a phone it adds the safe area of the device below the 72px.
- **Google sign-in (proposed):** not in the requirements yet. It goes under "Sign in", after an "or" divider. White, 1px `--google-border` border, `--google-text` text, "Continue with Google". Use Google's own button or the official "G" mark, never a redrawn one. The dashed box in the JPG marks the spot. If Google sign-in is off, hide the button and the divider.
- **Text field:** M 40px and L 48px (sign-in) with `type.body`; 1px `--field-border`, `radius.control`. Hover: `--ink-3` border. Focus: 2px `--brand` border, no outline. Error: see [Feedback and validation](feedback.md#feedback-and-validation).
- **Select field:** the box of the Text field with a native select and a drawn chevron. Error: the look of the Text field, with the icon 8px after the chevron.
- **Long text field:** a label, a textarea and a helper. 1px `--field-border`, `radius.control`, padding 8 12, `type.body`. Hover: `--ink-3` border. Focus: 2px `--brand` border. Error: the look of the Text field, with the icon at the top right.
- **Fuzzy date field:** a label, a 40px input and one line under it, in `type.mono`, ligatures off. 1px `--field-border`, `radius.control`. Hover, focus and error follow the Text field. The line shows the helper, the reading or the error: see [Fuzzy date field](feedback.md#fuzzy-date-field).
- **Person field:** a Text field that picks one Person. The panel is 304px wide, so the field is 264px. A Picker row needs more than the 264px field, so the list is a popover 512px wide. It opens 4px under the field, on its left edge, over the map. It shows at most three rows and scrolls past them. If no Person matches, a 264px notice replaces the list. `PersonField.tsx` holds its copy. The error follows the Text field, and `pin-messages.ts` holds its copy.
- **Add a pin button:** the primary Button, 40px high. A desktop map shows it at the top right, 12px left of the account control and level with it. `AddPinButton.tsx` holds its name.
- **Arrow link:** a text and the forward icon (16px, 4px gap) in `type.link`, with no underline. With an `href` it is a link: hover `--brand-hover`, pressed `--brand-pressed`, focus the ring. Without one it is a label for a row that is one link, and it turns `--brand-pressed` while that link is pressed.
- **Person row:** the whole row is a link to edit. Grid: name, a 216px Dates column, then an Arrow link label "Edit". Minimum height `size.row-l`. The name is "Surname, Given names" in `type.title`. A `type.small` line shows the maiden name and the matched spelling variant only when needed. The dates are one `type.mono-caption` line. `actions/dates.ts` holds the copy of both lines. An optional "Relationships" text link sits after the row link, and an optional "Pins" text link follows it. The phone form has no row link: its "Pins" link sits at the end of the row. Hover: `--surface-2` fill. Pressed: `--segment` fill and a `--brand-pressed` "Edit". Focus: the ring.
- **Relationship row:** the other Person's name, the Person row's line of dates, and an Arrow link "Edit". A parent or child row adds a `type.small` subtype. A spouse row adds a second `type.mono-caption` line for the marriage. `RelationshipRow.tsx` and `actions/dates.ts` hold the copy of both. It has no remove control and no phone form.
- **Picker row:** the whole row is a button that picks the Person. It has the Person row's note, line of dates and states. It has no phone form.
- **Place row:** one button that picks a Place: the name in `type.title`, an optional second name in `type.small` and `--ink-3`, and a `type.small` line. It has the states of the Picker row. `PlaceRow.tsx` holds the copy of the second name.
- **Search results:** a floating listbox. Each group has an `h3` heading in `type.overline` and `--ink-3`, then Picker rows or Place rows. The active row has the hover look. The "more" line and the empty line are `type.small` status lines in `--ink-3`. The caller sets the width. It hangs 4px under the Search bar, on its left edge. `usePersonSearch.tsx` holds the copy of the empty line.
- **Segmented control** (date precision, play speed): a `--segment` track; the selected segment is white with a small shadow.
- **Chips:** 28px pills. On: `--brand` border, `--brand-tint` fill. Off: `--line-strong` border, white.
- **Tabs:** the selected tab gets `--brand-tint`. A count badge in `--brand` shows active filters.
- **Layer rows:** a checkbox (accent `--brand`), the name in `type.label`, a one-line description in `--ink-3`. The description gives live facts, such as how many Pins the map shows on the date.
- **Event window field:** a name, a description, a Segmented control and the unit. `EventWindowField.tsx` holds the options and the unit. It ends the Pins group.
- **Date dock:** step back, a typed date field, step forward, Year / Month / Day, a contested-claims note and Play with 1, 5 or 10 yr/s. Under that is the 1652–today slider with epoch ticks and the contested years hatched. The thumb snaps to each step at the chosen precision. The date field is the only date readout. Then "Jump to" epoch buttons and keyboard hints.
- **Phone date sheet:** a non-modal bottom sheet, 128px collapsed and 432px expanded, with a grabber centred on the top edge. Collapsed: the stepper around the date field and a round Play, 8px after Forward. Expanded adds the slider, labelled 1652 and Today only. `BottomSheet.tsx` holds the name of the grabber.
- **Jurisdiction popup:** the place name valid on the Map date, coordinates in mono, then the jurisdiction chain as level / name rows, then pins at that spot. `Popup.tsx` holds the head copy.
- **Chain rows:** Each row shows a Polity name in `type.title`. The Polities that hold the point come first, and the country comes last. One `type.small` line under the name shows the Polity type, in sentence case. A range adds its first and last day to that line, after a " · ". Rows sit `space-gap-xs` apart. `ChainRows.tsx` and `chain.mts` hold the copy of a part with no boundary and of an empty chain. A 216px `LoadingBar` replaces the rows while they load. `ClickPopup` and `PinPopup` take `ChainRows` in the `chain` slot.
- **Person panel:** The panel takes the left slot of the desktop map in place of the Layers and Filters tabs. The header holds the name as "Given names Surname" in `type.h3`, the life dates as the Person row draws them, and a Close icon button. The Pin rows follow in date order. A phone shows the same list in a modal `Sheet`. The sheet has the name as its title, the life dates as its subtitle and no "Edit" link.
- **Person panel, states:** Loading: the header has the name if the caller has it, or a 180px `LoadingBar`, and no life dates; then three 216px bars. Failed: the header has the name with no life dates, or only Close; an error Alert and a secondary "Try again". No Pins: one line with the name. Unknown Person: one line and the Close icon button. `PersonPanel.tsx` holds the copy. A phone has no form of these states.
- **Pin row:** A row shows the Event glyph and the event type in an overline. Under it are the date reading in `type.title` and the recorded date in `type.mono-caption`. The Place name follows if the Place has one. The chain rows over the span of the Pin come last. A row shows no address. On a desktop row, "Edit" ends the overline line. Hover: `--surface-2` fill. Pressed: `--segment` fill. Focus: the ring. The row has `--space-inset-s` padding, `--space-gap-xs` gaps and a `--radius-control` corner. The glyph is `--size-icon-s` in `--pin`. `PinRow.tsx` holds the button name and the hidden edit text.
- **Pin row, not on the map:** One `type.small` line in `--ink-3`. The row is not a button. A Pin before 1652 or outside the map has this line in place of the chain rows. A Pin outside the life of the Person has the chain rows over its date after the line. `PinRow.tsx` holds the three lines.
- **Pin popup, Person link:** The name in `type.h3` is a `TextLink`, on a desktop and on a phone.
- **Count marker:** A `--pin` circle with the count marks Pins that overlap on the Map date: Pins closer than 40px, or Pins at one Place. For some markers, a press moves the map closer, to the first split of the group. Hover then shows only the hover look. The name of such a marker is "{count} Pins, zoom in". A marker at the closest zoom, or of one Place, spreads its Pins in a fan, and its name is "{count} Pins". `CountMarker.tsx` holds its name.
- **Fan of Pins:** Hover or a first tap on a marker that does not zoom in spreads the Pins in rings, from below the Place, clockwise in date order. `PinFan.tsx` holds its name.
- **Pin popup:** The popup is 304px wide and sits `pin-popup-gap` left of the Pin, with its pointer on the right edge. Near the top the popup stops at the free area, and the pointer still marks the Pin.
- **Pin popup, content:** The header holds the Event glyph in `--pin` and the event type in an overline. Under it are the Person's name in `type.h3` and a Close icon button, 8px up and right. Then come the date reading in `type.title` and the recorded date in `type.mono-caption`. A `--surface-2` box (radius `radius.control`, padding 12) holds an overline and the address. The chain rows follow that box. A desktop popup ends with a primary and a secondary button. `PinPopup.tsx` holds the copy.
- **Pin popup, Place line:** The `place` prop adds a line between the recorded date and the address box. The loaded state only draws it. The name is a `TextLink` with `onOpen`, and `type.body` text without it. The span follows in `type.small`, `--ink-3`, on one baseline. A phone draws the name as plain text, and a Place with no name has no line there. `PinPopup.tsx` holds the copy of a Place with no name.
- **Place name field:** A `TextField` "Place name" above Coordinates. It lists the "Places" group of the search results, up to 5 rows. A pick fixes Coordinates and Precision. `usePlaceName.ts` and `searchRows.ts` (`placeLine`) hold the helper copy and the rules for a named, an unnamed and a new Place.
- **Place names dialog:** A `DialogPanel` "Place names". It holds a name row per name, a secondary button that adds a name, then Save and Cancel. A remove button removes its row at once. Cancel restores it. `PlaceNamesDialog.tsx` holds the copy of the alerts and of the leave question. `name-rows.mts` holds the field errors.
- **Place name row:** A `TextField` "Name", a `FuzzyDateField` "From", a `FuzzyDateField` "To" and a `close` `IconButton` named "Remove {name}". From and To are `--size-date-field` wide.
- **Pin popup, phone:** A phone shows the popup in the Map date sheet, under the slider and a 1px `--line` rule. A `type.small` line in `--ink-3` ends it with the look-up-only note. `PinPopup.tsx` holds the copy.
- **Phone tap:** A tap on empty map shows the point, its coordinates and the chain rows in the Map date sheet. It ends with the note of the phone Pin popup. The head has a Close icon button. `PointDetails` draws it.
- **Pin popup, loading and failed:** The event type and both date lines show. While loading, a 180px bar replaces the name and a 216px bar replaces the address, each 20px high in `--line`. If the details fail, an error Alert replaces the address. A secondary "Try again" replaces the other buttons. `PinPopup.tsx` holds the copy of the failed state.
- **Click popup:** It has the frame of the Pin popup and sits `popup-gap` left of the point. An overline and the coordinates in `type.mono-caption` sit over the point. A Close icon button sits 8px up and right. A `small` line and a primary button end it. `ClickPopup.tsx` holds the copy. The popup is at least 124px high, so the pointer clears the bottom corner. The point shows as a 12px dot in `--brand` with a 2px `--surface` edge. The chain rows sit under the coordinates.
- **Notice card:** white card with the panel shadow, an icon, a `type.title` title and one line of help, plus up to two buttons. An optional Close icon button sits 8px up and right, as in the Pin popup.
- **Banner:** `--ink` background, white text, the `floating` shadow, top centre of the map, with one action. For problems that don't block the map.
- **Menu:** white card, popup shadow, 44px rows with an icon.
- **Dialog:** centred over a `--scrim`, `radius.panel`, close button top right.
- **Alert:** 1px system border, system background and text, padding 12 16, gap 12, a filled 20px icon, a `type.label` title and one line in `type.small`.
- **Toast:** white, popup shadow, bottom centre above the dock. An error toast stays and offers a retry. An info toast has an `info` icon in `--info-border`.
- **Search messages:** info toasts. `usePersonSearch.tsx` holds the copy.
- **Toast after a Pin save:** If one Polity holds the point and nothing in the chain changes, the toast names the chain, smallest first, with commas. In each other case, it names or counts the Polities that hold the point, with no parents. `chain.mts` holds the copy. It takes the `toast` slot.
- **Look up field:** A label, then a row of the Text field and a secondary M `Button` "Look up", 8px apart. Both are 40px high and align to the top, so a message under the field never moves the button. The field fills the row. The list or message sits under the row, at its full width.
- **Lookup results:** A floating surface with the name "Address matches" holds up to 5 Place rows. The first row is active. The `empty` line of `SearchResults` is the no-match message. If the lookup is not available, a warning `Alert` shows instead of the list. `AddressLookup.tsx` holds the copy of both.
- **Lookup credit line:** The last child of the results surface, under a 1px `--line` rule. It reads "Search by Photon · © OpenStreetMap contributors" in `type.small` and `--ink-3`, with 8px above and below and 24px at the sides. It wraps. "OpenStreetMap" is a small `TextLink` to https://www.openstreetmap.org/copyright. It is not an option, so the arrow keys skip it. Only a list with rows ends with it.
- **Place not known:** A `CheckboxField` under the Place name field marks a Pin with no Place. `PinForm.tsx` holds its label. When it is on, the form hides Place name, Look up, Coordinates and Precision, and keeps the address. On the edit form of a Pin with an inferred Place, its description reads "Shown at {Place} from your {event type} of {date}". With no Place name on the day, it reads "Shown at the place of your {event type} of {date}". The `{date}` part is the date reading. An exact date drops "In" or "On", and a month name keeps its capital letter. Each other date has a lower-case first letter.
- **Inferred Pin:** The Pins layer draws a second image under the glyph. It is a ring of 13px radius with a 2px dashed `--pin` stroke (14 dashes) and a 4.5px white halo. The date rule and the uncertainty halo stay. Selected adds the Pin ring outside the dashed ring.
- **Pin popup, inferred Place:** The frame of the Pin popup, with no chain. A `type.body` line gives the Pin that gave the Place; `app/components/overlays/PinPopup.tsx` holds its copy. Under it, a desktop popup has a `TextLink` to the edit form. It has no add button and no edit link. A phone shows the line as plain text and has no link.
- **Ocean group marker:** A `--pin` pill in `type.label`, white, on a 44px target. It is 32px high, with 12px padding and a 2px white edge. Hover: 36px high and the Pin halo. Pressed: 28px high and the halo. Focus: the ring. Selected: the Pin ring, while its list is open.
- **Ocean list:** The frame of the Pin popup, `popup-gap` right of the edge of the group, with its pointer on the left edge. It ends above the date dock. A tall list moves up, then its rows scroll under the heading. The heading is `type.h3`, with Close. A row has a `--line` rule above it and 12px padding. Line 1 is the Person as a `TextLink` and, on a desktop, the `TextLink` of the inferred popup at the end. Then come the lines of a Pin row. A phone shows the list in the Map date sheet. `OceanList.tsx` holds the copy.
- **Pin row, no place:** A `PinRow` with an inferred Place or with no Place. It has one note line in `type.small` and `--ink-3`, where a row with its own Place shows the chain. A reason line sits under the note, in the same style. `PinRow.tsx` holds the copy.
- **Legend rows, no place:** "Inferred place" has a 32 × 24 swatch: the Pin disc of "Uncertain date" inside a dashed ring of 10.5px radius. The row for an Unmapped pin has a 32 × 16 `--pin` pill with a 2px white edge. Each swatch sits 12px from its text. A swatch is decoration.

Every control has the five states on its component card.

The states are default, hover, focus, pressed and disabled. A link Button has no disabled state. Buttons can be busy. A disabled Text link is plain text.

Hover darkens or tints. Pressed goes a step darker (`--brand-pressed`, or `--brand-tint` for secondary controls). Disabled uses `--ink-disabled` on `--line` or `--surface-2`. Toggles keep their "on" look after release. Nothing important appears only on hover.
