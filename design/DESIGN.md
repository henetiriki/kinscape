# KinScape design

The look of KinScape: fonts, colours, components and the map style. The JPGs in this folder are the reference screens from the [design canvas](https://claude.ai/artifact/KNh9aZWeMNtsNSWtWLCbzU). [`docs/requirements.md`](../docs/requirements.md) holds behaviour. The [design system](https://claude.ai/artifact/3beQGzd1oHSga2LhPanAVi) holds the same tokens, fonts and icons for Claude.

## Design files

Each file in `design/topics/` has `paths:` frontmatter. `npm run plan:new` lists the files whose paths match an issue. These are not `.claude/rules/` files. CI edits them, and CI never edits a rule file: it is a [hand-back path](../.claude/rules/topics/scope.md#hand-back).

- [foundations.md](topics/foundations.md): Brand, Fonts, Colours, Shape and depth, Motion.
- [layout.md](topics/layout.md): Layout.
- [components.md](topics/components.md): In the repo, Components.
- [feedback.md](topics/feedback.md): States, Feedback and validation.
- [map.md](topics/map.md): Event glyphs, Map style, Attributions.
- [tokens.md](topics/tokens.md): how a token value travels. The design system does not read it.

## Screens

| Screen                                            | File                                                                         |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| Sign in, desktop                                  | [sign-in-desktop.jpg](sign-in-desktop.jpg)                                   |
| Sign in, phone                                    | [sign-in-phone.jpg](sign-in-phone.jpg)                                       |
| Sign in, phone, wrong password                    | [sign-in-phone-error.jpg](sign-in-phone-error.jpg)                           |
| Sign in, desktop, can't sign in right now         | [sign-in-unavailable.jpg](sign-in-unavailable.jpg)                           |
| Sign in, phone, can't sign in right now           | [sign-in-phone-unavailable.jpg](sign-in-phone-unavailable.jpg)               |
| Map, desktop, Layers tab, point clicked           | [map-desktop.jpg](map-desktop.jpg)                                           |
| Map, desktop, Filters tab                         | [map-desktop-filters.jpg](map-desktop-filters.jpg)                           |
| Map, phone, look-up only (NFR-05)                 | [map-phone.jpg](map-phone.jpg)                                               |
| Map, phone, sheet collapsed                       | [map-phone-collapsed.jpg](map-phone-collapsed.jpg)                           |
| Map, phone, Layers screen                         | [map-phone-layers.jpg](map-phone-layers.jpg)                                 |
| Map, phone, Filters                               | [map-phone-filters.jpg](map-phone-filters.jpg)                               |
| Map, phone on its side, sheet collapsed           | [map-phone-landscape.jpg](map-phone-landscape.jpg)                           |
| First load                                        | [map-loading.jpg](map-loading.jpg)                                           |
| First load, phone                                 | [map-loading-phone.jpg](map-loading-phone.jpg)                               |
| No pins in the tree                               | [map-empty-tree.jpg](map-empty-tree.jpg)                                     |
| No pins in the tree, phone                        | [map-empty-tree-phone.jpg](map-empty-tree-phone.jpg)                         |
| No pins on this date                              | [map-empty-date.jpg](map-empty-date.jpg)                                     |
| No pins on this date, phone                       | [map-empty-date-phone.jpg](map-empty-date-phone.jpg)                         |
| No pins on this date, with filters                | [map-empty-date-filters.jpg](map-empty-date-filters.jpg)                     |
| Districts layer on                                | [map-districts.jpg](map-districts.jpg)                                       |
| Districts layer on, phone                         | [map-districts-phone.jpg](map-districts-phone.jpg)                           |
| Terrain failed to load                            | [map-offline.jpg](map-offline.jpg)                                           |
| Terrain failed to load, phone                     | [map-offline-phone.jpg](map-offline-phone.jpg)                               |
| Account menu (M2)                                 | [map-account-menu.jpg](map-account-menu.jpg)                                 |
| Account menu, phone (M2)                          | [map-account-menu-phone.jpg](map-account-menu-phone.jpg)                     |
| Sources and attributions                          | [map-sources.jpg](map-sources.jpg)                                           |
| Sources and attributions, phone                   | [map-sources-phone.jpg](map-sources-phone.jpg)                               |
| Credits at 800px, collapsed                       | [map-credits-narrow.jpg](map-credits-narrow.jpg)                             |
| Credits at 800px, expanded                        | [map-credits-narrow-open.jpg](map-credits-narrow-open.jpg)                   |
| Map style: MapLibre layer stack                   | [map-style.jpg](map-style.jpg)                                               |
| Map style, phone                                  | [map-style-phone.jpg](map-style-phone.jpg)                                   |
| Invalid date typed in the dock                    | [map-date-invalid.jpg](map-date-invalid.jpg)                                 |
| Invalid date typed in the dock, phone             | [map-date-invalid-phone.jpg](map-date-invalid-phone.jpg)                     |
| Pins, count marker and its four looks             | [map-pin-count.jpg](map-pin-count.jpg)                                       |
| Pins, fan-out, one Pin under hover                | [map-pin-fan.jpg](map-pin-fan.jpg)                                           |
| Pins, fan-out, phone, after the first tap         | [map-pin-fan-phone.jpg](map-pin-fan-phone.jpg)                               |
| Pin popup, details did not load                   | [map-pin-popup-failed.jpg](map-pin-popup-failed.jpg)                         |
| Add a pin, the map with the button                | [map-add-pin.jpg](map-add-pin.jpg)                                           |
| Search, results                                   | [map-search.jpg](map-search.jpg)                                             |
| Search, other name matched                        | [map-search-other-name.jpg](map-search-other-name.jpg)                       |
| Search, nothing matches                           | [map-search-no-match.jpg](map-search-no-match.jpg)                           |
| Search, a person has no pins                      | [map-search-no-pins.jpg](map-search-no-pins.jpg)                             |
| Search, filters hide a person                     | [map-search-filters-hide.jpg](map-search-filters-hide.jpg)                   |
| Search, a place has no pins on the date           | [map-search-place-no-pins.jpg](map-search-place-no-pins.jpg)                 |
| Search, a person has no pins on the map           | [map-search-off-map.jpg](map-search-off-map.jpg)                             |
| Search, filters hide a place                      | [map-search-place-filters-hide.jpg](map-search-place-filters-hide.jpg)       |
| Search, phone, results                            | [map-phone-search.jpg](map-phone-search.jpg)                                 |
| Search, phone, a place has no pins on the date    | [map-phone-search-place-no-pins.jpg](map-phone-search-place-no-pins.jpg)     |
| Add a pin, click popup with the chain             | [pin-click-chain.jpg](pin-click-chain.jpg)                                   |
| Add a pin, click popup, no boundary known         | [pin-click-no-boundary.jpg](pin-click-no-boundary.jpg)                       |
| Map, phone, tap on empty map with the chain       | [pin-click-chain-phone.jpg](pin-click-chain-phone.jpg)                       |
| Pin popup with the chain                          | [pin-popup-chain.jpg](pin-popup-chain.jpg)                                   |
| Pin popup with the chain, a range of dates        | [pin-popup-chain-range.jpg](pin-popup-chain-range.jpg)                       |
| Pin popup with the chain, loading                 | [pin-popup-chain-loading.jpg](pin-popup-chain-loading.jpg)                   |
| Pin popup with the chain, phone sheet             | [pin-popup-chain-phone.jpg](pin-popup-chain-phone.jpg)                       |
| Pin popup with the Place name                     | [pin-popup-place.jpg](pin-popup-place.jpg)                                   |
| Pin popup with the Place name, 2022               | [pin-popup-place-2022.jpg](pin-popup-place-2022.jpg)                         |
| Pin popup with the nearest Place name, 1790       | [pin-popup-place-1790.jpg](pin-popup-place-1790.jpg)                         |
| Pin popup, Place with no name                     | [pin-popup-place-unnamed.jpg](pin-popup-place-unnamed.jpg)                   |
| Pin popup with the Place name, phone sheet        | [pin-popup-place-phone.jpg](pin-popup-place-phone.jpg)                       |
| Add a pin, toast after a save                     | [pin-saved-toast.jpg](pin-saved-toast.jpg)                                   |
| Add a pin, empty panel                            | [pin-form-empty.jpg](pin-form-empty.jpg)                                     |
| Add a pin, panel filled after a click             | [pin-form.jpg](pin-form.jpg)                                                 |
| Add a pin, field errors                           | [pin-form-errors.jpg](pin-form-errors.jpg)                                   |
| Add a pin, Place fixed                            | [pin-form-existing-place.jpg](pin-form-existing-place.jpg)                   |
| Add a pin, saving                                 | [pin-form-saving.jpg](pin-form-saving.jpg)                                   |
| Add a pin, save failed                            | [pin-form-save-failed.jpg](pin-form-save-failed.jpg)                         |
| Add a pin, no people in the Tree                  | [pin-form-no-people.jpg](pin-form-no-people.jpg)                             |
| Edit a pin                                        | [pin-edit.jpg](pin-edit.jpg)                                                 |
| Edit a pin, point moved                           | [pin-edit-moved.jpg](pin-edit-moved.jpg)                                     |
| Edit a pin, loading                               | [pin-edit-loading.jpg](pin-edit-loading.jpg)                                 |
| Edit a pin, did not load                          | [pin-edit-load-failed.jpg](pin-edit-load-failed.jpg)                         |
| Add a pin, Place name empty                       | [pin-form-place-empty.jpg](pin-form-place-empty.jpg)                         |
| Add a pin, Place name with matches                | [pin-form-place-matches.jpg](pin-form-place-matches.jpg)                     |
| Add a pin, new Place name                         | [pin-form-place-new.jpg](pin-form-place-new.jpg)                             |
| Add a pin, Place picked                           | [pin-form-place-picked.jpg](pin-form-place-picked.jpg)                       |
| Add a pin, Place fixed, with a name               | [pin-form-place-fixed.jpg](pin-form-place-fixed.jpg)                         |
| Add a pin, Place fixed, with no name              | [pin-form-place-unnamed.jpg](pin-form-place-unnamed.jpg)                     |
| Edit a pin, Place name                            | [pin-edit-place.jpg](pin-edit-place.jpg)                                     |
| Place names dialog                                | [place-names.jpg](place-names.jpg)                                           |
| Place names dialog, a Place with no name          | [place-names-empty.jpg](place-names-empty.jpg)                               |
| Place names dialog, field errors                  | [place-names-errors.jpg](place-names-errors.jpg)                             |
| Place names dialog, save failed                   | [place-names-save-failed.jpg](place-names-save-failed.jpg)                   |
| Place names dialog, leave without saving          | [place-names-leave.jpg](place-names-leave.jpg)                               |
| Place names dialog, conflict                      | [place-names-conflict.jpg](place-names-conflict.jpg)                         |
| People list                                       | [people-list.jpg](people-list.jpg)                                           |
| People list, filter finds nothing                 | [people-list-no-match.jpg](people-list-no-match.jpg)                         |
| People list, no people yet                        | [people-empty.jpg](people-empty.jpg)                                         |
| People list, failed to load                       | [people-load-failed.jpg](people-load-failed.jpg)                             |
| People list, loading                              | [people-loading.jpg](people-loading.jpg)                                     |
| People list, loading, phone                       | [people-loading-phone.jpg](people-loading-phone.jpg)                         |
| People list, phone, read-only                     | [people-list-phone.jpg](people-list-phone.jpg)                               |
| Person form, add                                  | [person-new.jpg](person-new.jpg)                                             |
| Person form, edit                                 | [person-edit.jpg](person-edit.jpg)                                           |
| Person form, errors after Save                    | [person-errors.jpg](person-errors.jpg)                                       |
| Person form, save failed                          | [person-save-failed.jpg](person-save-failed.jpg)                             |
| Person form, changed by another edit              | [person-conflict.jpg](person-conflict.jpg)                                   |
| Person not found                                  | [person-not-found.jpg](person-not-found.jpg)                                 |
| Person form, phone, notice                        | [person-form-phone.jpg](person-form-phone.jpg)                               |
| Fuzzy dates, readings and messages                | [fuzzy-date-readings.jpg](fuzzy-date-readings.jpg)                           |
| Relationships, page, three groups                 | [person-relationships.jpg](person-relationships.jpg)                         |
| Relationships, no links yet                       | [person-relationships-empty.jpg](person-relationships-empty.jpg)             |
| Relationships, failed to load                     | [person-relationships-load-failed.jpg](person-relationships-load-failed.jpg) |
| Relationship dialog, step 1, pick a person        | [relationship-pick.jpg](relationship-pick.jpg)                               |
| Relationship dialog, step 1, filter finds nothing | [relationship-pick-no-match.jpg](relationship-pick-no-match.jpg)             |
| Relationship dialog, step 1, no other person      | [relationship-pick-empty.jpg](relationship-pick-empty.jpg)                   |
| Relationship dialog, step 2, parent               | [relationship-details-parent.jpg](relationship-details-parent.jpg)           |
| Relationship dialog, step 2, spouse               | [relationship-details-spouse.jpg](relationship-details-spouse.jpg)           |
| Relationship dialog, edit a spouse link           | [relationship-edit-spouse.jpg](relationship-edit-spouse.jpg)                 |
| Relationship dialog, cycle refused                | [relationship-cycle.jpg](relationship-cycle.jpg)                             |
| Relationship dialog, save failed                  | [relationship-save-failed.jpg](relationship-save-failed.jpg)                 |
| Relationship messages                             | [relationship-messages.jpg](relationship-messages.jpg)                       |
| Person form, edit, leave warning                  | [person-edit-leave.jpg](person-edit-leave.jpg)                               |
| Person panel, five pins                           | [person-panel.jpg](person-panel.jpg)                                         |
| Person panel, a pin before 1652                   | [person-panel-early.jpg](person-panel-early.jpg)                             |
| Person panel, loading                             | [person-panel-loading.jpg](person-panel-loading.jpg)                         |
| Person panel, pins failed to load                 | [person-panel-failed.jpg](person-panel-failed.jpg)                           |
| Person panel, no pins                             | [person-panel-no-pins.jpg](person-panel-no-pins.jpg)                         |
| Person panel, unknown person                      | [person-panel-unknown.jpg](person-panel-unknown.jpg)                         |
| Person panel, phone                               | [person-panel-phone.jpg](person-panel-phone.jpg)                             |
| Pin popup, name as a link                         | [pin-popup-person-link.jpg](pin-popup-person-link.jpg)                       |
| Pin popup, phone, name as a link                  | [pin-popup-person-link-phone.jpg](pin-popup-person-link-phone.jpg)           |
| People list, Pins link                            | [people-list-pins.jpg](people-list-pins.jpg)                                 |
| People list, phone, Pins link                     | [people-list-pins-phone.jpg](people-list-pins-phone.jpg)                     |
| Lookup, busy                                      | [pin-form-lookup-busy.jpg](pin-form-lookup-busy.jpg)                         |
| Lookup, results                                   | [pin-form-lookup-results.jpg](pin-form-lookup-results.jpg)                   |
| Lookup, picked                                    | [pin-form-lookup-picked.jpg](pin-form-lookup-picked.jpg)                     |
| Lookup, no match                                  | [pin-form-lookup-no-match.jpg](pin-form-lookup-no-match.jpg)                 |
| Lookup, unavailable                               | [pin-form-lookup-unavailable.jpg](pin-form-lookup-unavailable.jpg)           |
| Add a pin, no place, off                          | [pin-form-no-place-off.jpg](pin-form-no-place-off.jpg)                       |
| Add a pin, no place, on                           | [pin-form-no-place.jpg](pin-form-no-place.jpg)                               |
| Edit a pin, no place, off                         | [pin-edit-no-place-off.jpg](pin-edit-no-place-off.jpg)                       |
| Edit a pin, no place, on                          | [pin-edit-no-place.jpg](pin-edit-no-place.jpg)                               |
| Inferred Pin on the map                           | [map-pin-inferred.jpg](map-pin-inferred.jpg)                                 |
| Inferred Pin popup                                | [pin-popup-inferred.jpg](pin-popup-inferred.jpg)                             |
| Inferred Pin popup, phone                         | [pin-popup-inferred-phone.jpg](pin-popup-inferred-phone.jpg)                 |
| Ocean group                                       | [map-ocean-group.jpg](map-ocean-group.jpg)                                   |
| Ocean list                                        | [ocean-list.jpg](ocean-list.jpg)                                             |
| Ocean list, 12 rows                               | [ocean-list-long.jpg](ocean-list-long.jpg)                                   |
| Ocean list, phone                                 | [ocean-list-phone.jpg](ocean-list-phone.jpg)                                 |
| Person panel, no place                            | [person-panel-no-place.jpg](person-panel-no-place.jpg)                       |
| Legend, no place                                  | [map-legend-no-place.jpg](map-legend-no-place.jpg)                           |
| Sources, lookup                                   | [map-sources-lookup.jpg](map-sources-lookup.jpg)                             |
| Draft: Look up field                              | [draft-lookup-field.jpg](draft-lookup-field.jpg)                             |
| Draft: credit line                                | [draft-lookup-credit.jpg](draft-lookup-credit.jpg)                           |
| Draft: inferred Pin                               | [draft-inferred-pin.jpg](draft-inferred-pin.jpg)                             |
| Draft: ocean group                                | [draft-ocean-group.jpg](draft-ocean-group.jpg)                               |
| Draft: ocean list                                 | [draft-ocean-list.jpg](draft-ocean-list.jpg)                                 |
| Draft: Pin row, no place                          | [draft-pin-row-no-place.jpg](draft-pin-row-no-place.jpg)                     |

![Map, desktop](map-desktop.jpg)

People, pins and boundary shapes in the JPGs are illustrative, not data.

`npm run design:check` renders each screen in `screens.json` beside its HTML snapshot and ignores the map. It writes the differences to `test-results/design/`. Every screen is `blocking`: CI fails above the threshold. It also opens each screen at 200% root text size, and CI fails on each failure: see [Units](topics/tokens.md#units).

[CANVAS.md](CANVAS.md) gives the path for a design. It also says how to refresh the canvas copy and make the snapshots and JPGs.

### Proposed screens

Not built. The sign-in rows show Google sign-in: see [Components](topics/components.md#components). The account menu rows show "Export all data" (M3) and the last backup time (M6).

| Screen                                   | File                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| Sign in, desktop, proposed               | [sign-in-desktop-proposed.jpg](sign-in-desktop-proposed.jpg)               |
| Sign in, phone, proposed                 | [sign-in-phone-proposed.jpg](sign-in-phone-proposed.jpg)                   |
| Sign in, phone, wrong password, proposed | [sign-in-phone-error-proposed.jpg](sign-in-phone-error-proposed.jpg)       |
| Account menu, proposed                   | [map-account-menu-proposed.jpg](map-account-menu-proposed.jpg)             |
| Account menu, phone, proposed            | [map-account-menu-phone-proposed.jpg](map-account-menu-phone-proposed.jpg) |

## Copy

- Use the requirements' Key concepts terms (Map date, Pin, Polity, Jurisdiction chain).
- Sentence case everywhere, except map labels for polities and context areas.
- Names on the map are the names valid on the map date (MAP-06).
- No sign-up wording. The sign-in page says whoever runs KinScape creates accounts.

## Not designed yet

These have no design: see `AGENTS.md`.

- The screens that add or edit sources.
- The popup for a click inside a contested area: how it shows both claims (BND-04, MAP-07).
- Life trail and migration view (EXP-06, EXP-07).
- The changed-border flash (MAP-11).
- The view that compares two dates (MAP-12).
- Pin warnings (PIN-08) and source records on the map (PIN-07).
- Tablet layout (NFR-05).
