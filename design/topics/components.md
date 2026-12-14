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
| `overlays`   | Modal, Dialog, Sheet, BottomSheet, Menu, Popup, PinPopup, ClickPopup, ChainRows, PlaceRow, SearchResults, PlacedAt                             |
| `layout`     | ColumnLayout, SignInLayout, MapLayout                                                                                                          |
| `auth`       | What only sign-in uses: SignInHero, SignInForm                                                                                                 |

The design system also holds components from `features/map/components/`, `features/people/components/` and `lib/ui/`.

**Page rule.** A screen's Spec names the components it needs and lists any that are missing under **Flagged concerns**. If other pages reuse a part, or it has states of its own, make it a component. Never build it inside a page.

- Before you build Google sign-in, file an Intent issue.
- A media query can't read a variable, so `npm run tokens` writes each marked `@media` condition from `breakpoint`, and `breakpoints.test.ts` checks it.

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
- **Text field:** M 40px and L 48px (sign-in) with `type.body`; 1px `--field-border`, `radius.control`. Hover: `--ink-3` border. Focus: 2px `--brand` border, no outline. Error: see [Feedback and validation](feedback.md#feedback-and-validation). Clear the password after a failed sign-in.
- **Select field:** the box of the Text field with a native select and a drawn chevron. Error: the look of the Text field, with the icon 8px after the chevron.
- **Long text field:** a label, a textarea and a helper. 1px `--field-border`, `radius.control`, padding 8 12, `type.body`. It resizes up and down only, scrolls long content inside, and takes a `maxLength`. Hover: `--ink-3` border. Focus: 2px `--brand` border. Error: the look of the Text field, with the icon at the top right and the message in place of the helper.
- **Fuzzy date field:** a label, a 40px input and one line under it, in `type.mono`, ligatures off. 1px `--field-border`, `radius.control`. Hover, focus and error follow the Text field. The line shows the helper, the reading or the error: see [Fuzzy date field](feedback.md#fuzzy-date-field).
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
- **Pin row:** A row shows the Event glyph and the event type in an overline. Under it are the date reading in `type.title` and the recorded date in `type.mono-caption`. The Place name follows if the Place has one. The chain rows over the span of the Pin come last. A row shows no address. A desktop row has "Edit" ending the overline line. Hover: `--surface-2` fill. Pressed: `--segment` fill. Focus: the ring. The row has `--space-inset-s` padding, `--space-gap-xs` gaps and a `--radius-control` corner. The glyph is `--size-icon-s` in `--pin`. The button has the name "Birth, about 1850", and its description holds the Place and the chain. "Edit" has the same words as hidden text. A phone row has no "Edit".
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

Every control has the five states on its component card.

The states are default, hover, focus, pressed and disabled. A link Button has no disabled state. Buttons can be busy. A disabled Text link is plain text.

Hover darkens or tints. Pressed goes a step darker (`--brand-pressed`, or `--brand-tint` for secondary controls). Disabled uses `--ink-disabled` on `--line` or `--surface-2`. Toggles keep their "on" look after release. Nothing important appears only on hover.
