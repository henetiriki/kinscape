# Plan: SC.17: The phone at 390px, the landscape board, and the last weak keeps move to a scale

- **Spec:** #1298
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06), [NFR-08](../docs/requirements.md#nfr-08)
- **Status:** approved

## Approach

The Spec holds each value and each reader (Behaviour 1 to 6, D1 to D24). This plan adds only the values that the Spec leaves to the build. D23 A sets the landscape board, its snapshot and its screen to 844 × 392, on the 4px grid. `e2e/map-furniture.spec.ts` keeps 844 × 390. D24 A drops the `data-own` of the Map-pin-count card. The tokens file is a hand-back path, so a local session builds the whole Spec.

## Components

| Part                        | Component                                                     |
| --------------------------- | ------------------------------------------------------------- |
| Landscape board frame       | `KinScape.MapLayout` (`app/components/layout/`)               |
| Search pill with the Avatar | `KinScape.SearchBar` `form: 'pill'`, `KinScape.Avatar`        |
| Layers button               | `KinScape.LayersButton` (`features/map/components/`)          |
| Collapsed sheet             | `KinScape.DateDock` with `sheet` (`features/map/components/`) |
| Credits line                | `KinScape.Credits` (`features/map/components/`)               |
| Phone credits box           | `PhoneCredits`, exported from `MapShell.tsx` (D18)            |
| Try-it field on Fuzzy dates | `KinScape.FuzzyDateField` (`features/people/components/`)     |

## Files that change

| File                                                                                                   | New / changed | What                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design/kinscape.tokens.json`                                                                          | changed       | Five `size` tokens (D13), `focus.offset` → `{scale.space.100}`, `layout.slider-thumb` → `{size.control-small}`. Each `$description` is below                                                                                                                                                                                                         |
| `app/tokens.css`, `design/tokens.generated.ts`                                                         | changed       | `npm run tokens`. `focusPx.offset` and `layoutPx['slider-thumb']` go                                                                                                                                                                                                                                                                                 |
| `features/map/components/DateSlider.module.css`                                                        | changed       | `--range-height: var(--layout-slider-thumb)`. Input `height: calc(var(--layout-slider-thumb) + 2 * var(--space-inset-xs))`. The thumb `margin-top` line goes, because the range height equals the thumb (D21)                                                                                                                                        |
| `features/map/components/Legend.module.css`                                                            | changed       | `.stroke` and `.pinBox` read `--size-swatch-stroke` and `--size-swatch-pin`. Both `--box-height` lines go                                                                                                                                                                                                                                            |
| `app/screens/map-pin-count/MapPinCountScreen.module.css`                                               | changed       | `.card` reads `--size-pin-count-card`. The `--card` line goes                                                                                                                                                                                                                                                                                        |
| `features/map/components/MapShell.tsx`                                                                 | changed       | `export const PhoneCredits = ({ children }: { children: ReactNode })`: the `styles.credits` box. `Dock` mounts it                                                                                                                                                                                                                                    |
| `app/screens/map-frame.tsx`                                                                            | changed       | `credits?: (phone: boolean) => ReactNode`. Phone: `PhoneCredits` with `credits(true)` before the `Dock`, in the `dock` slot. Desktop: `credits={credits?.(false)}` on `MapLayout`                                                                                                                                                                    |
| `app/screens/map-phone-landscape/page.tsx`                                                             | new           | `requireDevPage()`, `metadata.title` "Map, phone on its side". Passes `loadAppData().sources` to the screen                                                                                                                                                                                                                                          |
| `app/screens/map-phone-landscape/MapPhoneLandscapeScreen.tsx`                                          | new           | `'use client'`. `MapFrame` with `credits={phone => <Credits collapsible={!phone} onOpenAttributions={noop} showPolities sources={sources} />}`                                                                                                                                                                                                       |
| `app/screens/map-phone-landscape/__tests__/page.test.tsx`                                              | new           | Phone (`matchMedia` true): the credits text sits in the dock above the sheet, no "Credits" button. Desktop: a "Credits" button in `[data-slot="credits"]`. The title                                                                                                                                                                                 |
| `lib/design/shots.mts`                                                                                 | changed       | `const LANDSCAPE = new Set(['map-phone-landscape'])`, checked first: `{ fullPage: false, height: 392, scale: 2, width: 844 }`                                                                                                                                                                                                                        |
| `lib/design/__tests__/shots.test.ts`                                                                   | changed       | Row `['map-phone-landscape', 844, 392, 2, false]`                                                                                                                                                                                                                                                                                                    |
| `design/screens.json`                                                                                  | changed       | `map-phone-landscape`, `/screens/map-phone-landscape`, 844 × 392, `blocking`, after `map-pin-fan-phone`                                                                                                                                                                                                                                              |
| `lib/design/__tests__/screens.test.ts`                                                                 | changed       | `SCREEN_ONLY` row, with the blocker of Behaviour 2                                                                                                                                                                                                                                                                                                   |
| `design/DESIGN.md`                                                                                     | changed       | Row "Map, phone on its side, sheet collapsed" → `map-phone-landscape.jpg`, after "Map, phone, Filters"                                                                                                                                                                                                                                               |
| `lib/design/__tests__/design.test.ts`                                                                  | changed       | `:93` gives 4. `:409`: a `focus` token that refers to a rem `scale` step may be rem. `:223-237` use `size.touch`. `:475` 84 → 85. `STEPS` gets the three `scale.length` tokens. `SMALL_TYPE.credits.reason` is below                                                                                                                                 |
| `scripts/__tests__/design-export.test.ts`                                                              | changed       | `:74-75` 84 → 85                                                                                                                                                                                                                                                                                                                                     |
| `lib/design/__tests__/heights.test.ts`                                                                 | changed       | `--range-height: var(--layout-slider-thumb);`                                                                                                                                                                                                                                                                                                        |
| `lib/design/__tests__/system.test.ts`                                                                  | changed       | `:101` 240 → 245                                                                                                                                                                                                                                                                                                                                     |
| `lib/design/types.ts`                                                                                  | changed       | `pad: 0 \| string` (D22). `frame?: string`. Each comment says "CSS length"                                                                                                                                                                                                                                                                           |
| `lib/design/cards.mts`                                                                                 | changed       | `STYLE`: `gap: var(--space-gap-m) var(--space-gap-l)`, `gap: var(--space-gap-xs)`, `margin-bottom: var(--space-stack-xs)`, `padding: ${pad} 0`, `height: ${frame}`                                                                                                                                                                                   |
| `lib/design/states.mts`                                                                                | changed       | `:697` and `:1166` `'var(--space-inset-5xl)'`, `:962` `'var(--space-inset-3xl)'`. The three `frame` → `'var(--size-gallery-frame)'`. `CREDITS_BOX` → `+ var(--size-credits-caption)`. The `:179` note goes                                                                                                                                           |
| `lib/design/__tests__/cards.test.ts`                                                                   | changed       | `:208` and `:213` expect `var(--size-gallery-frame)`                                                                                                                                                                                                                                                                                                 |
| `e2e/gallery-looks.spec.ts`                                                                            | changed       | One `reach` from `--focus-width` + `--focus-offset` on `:root`, in `:521-523` and `:552-555` (D15). `:746` expects that offset (D16). The 200% test at `:1246` adds the Legend: a line swatch is 64 × 24, the Pin swatch 64 × 48                                                                                                                     |
| `e2e/design.spec.ts`                                                                                   | changed       | `:87` expects the `--focus-offset` of `:root` (D16)                                                                                                                                                                                                                                                                                                  |
| `e2e/date-dock.spec.ts`                                                                                | changed       | New test, `/` at 1440 × 900 with `LARGE_TEXT`: a probe of `height: var(--layout-slider-thumb)` is 56px, the slider input is 88px high                                                                                                                                                                                                                |
| `e2e/sideways.ts`, `e2e/map-furniture.spec.ts`                                                         | changed       | `SIZES` gets 390 × 844                                                                                                                                                                                                                                                                                                                               |
| `design/topics/foundations.md`                                                                         | changed       | `:70` "4px offset"                                                                                                                                                                                                                                                                                                                                   |
| `design/topics/tokens.md`                                                                              | changed       | `:122`, the text of Behaviour 4                                                                                                                                                                                                                                                                                                                      |
| `design/canvas/project/Map-phone-landscape.dc.html`                                                    | new           | As `Map-pin-fan-phone.dc.html`: frame 844 × 392 over `--map-sea`, `search`, `layers` and a `dock` of the credits box (`padding: 0 var(--size-gutter-phone) var(--space-inset-2xs); text-align: right`) and the collapsed `DateDock` (`day: 91109`, `lastDay: 136894`). `SOURCES` copies `data/sources.json`, as `Map-credits-narrow.dc.html:41` does |
| `design/canvas/project/canvas.json`, `design/canvas/export.json`                                       | changed       | Board at `x` 3400, `y` 0, 844 × 392, page `map`, title "Map — phone on its side, sheet collapsed", after `Map-phone-filters.dc.html` in `order`. Snapshot viewport 844 × 392                                                                                                                                                                         |
| `Map-pin-count.dc.html`, `Map-style.dc.html`, `Map-style-phone.dc.html`, `Fuzzy-date-readings.dc.html` | changed       | Behaviour 3 and 4. `:86` of Map-pin-count loses `data-own` (D24)                                                                                                                                                                                                                                                                                     |

The `$description` of each changed token:

- `size.pin-count-card`: "Width of the looks card on the Map-pin-count board."
- `size.swatch-stroke`: "Height of a border swatch in the Legend."
- `size.swatch-pin`: "Height of the Pin swatch in the Legend."
- `size.credits-caption`: "Width of a case caption beside the open Credits card in the gallery."
- `size.gallery-frame`: "Height of each state's control in a layout card of the gallery."
- `layout.slider-thumb`: "Width and height of the date slider thumb. The track and the hit area grow with it."

The `credits` reason of `SMALL_TYPE`: "The licences need the credits line on the map at all times (NFR-08). 11px is the floor of the type scale, so the line covers the least of the map."

## Order of work

1. Tests first: the 390px sizes, `shots.test.ts`, `screens.test.ts`, the ring checks, the slider and Legend checks.
2. Tokens, CSS and `npm run tokens`.
3. `PhoneCredits`, `MapFrame`, the route and its test.
4. `shots.mts`, `screens.json`, `DESIGN.md`, the counts.
5. `types.ts`, `cards.mts`, `states.mts` and their tests.
6. Docs.
7. Design system steps 2 to 7 of [Changing the design system](../design/CANVAS.md#changing-the-design-system). Step 7 edits the five boards of the table. The tech lead runs steps 3 to 5 and `! npm run design:export`, because the sandbox cannot start Chromium.
8. The checks of AGENTS.md › Commands.

## Risks

- A card case can outgrow its card after the 512px frames or the DateField pad. If the `gallery` job fails, the build raises that card's `@dsCard` `height` (D19). It changes no other value.
- At 200% text the dock grows by 44px. If `e2e/map-furniture.spec.ts` or `e2e/large-text.spec.ts` fails, stop and raise a decision. Do not shrink the thumb.
- The ring reach grows from 4px to 6px. If `e2e/map-zoom.spec.ts:212` finds a zoom ring cut by an ancestor, stop and raise a decision.
- The pin screens can fail `design:check` locally at under 1%. CI is the proof.

## Proof

| Acceptance check | Proven by                                                                 |
| ---------------- | ------------------------------------------------------------------------- |
| 1, 2             | `e2e/widths.spec.ts`, `e2e/map-furniture.spec.ts` at 390 × 844            |
| 3, 5             | `npm run design:export`; `e2e/design-check.spec.ts` `map-phone-landscape` |
| 4                | `shots.test.ts`; the sweep in `screens.test.ts`                           |
| 6, 7             | `app/screens/map-phone-landscape/__tests__/page.test.tsx`                 |
| 8                | `screens.test.ts`                                                         |
| 9, 17            | `npm run design:export`; review of the board diff                         |
| 10               | `e2e/design-check.spec.ts` `map-pin-count`; `sizes.test.ts`               |
| 11               | `design.test.ts:93`; `e2e/design.spec.ts`                                 |
| 12               | `e2e/gallery-looks.spec.ts`, `e2e/design.spec.ts`                         |
| 13               | Review                                                                    |
| 14               | `e2e/gallery-looks.spec.ts` 200% test                                     |
| 15               | `design.test.ts` (no typed token)                                         |
| 16               | `e2e/date-dock.spec.ts`                                                   |
| 18, 19, 20       | `cards.test.ts`; the `gallery` job                                        |
| 21               | `design.test.ts` `SMALL_TYPE`                                             |
| 22, 23, 24       | `npm run design:check`; the design system steps; the sha256 compare       |
| 25               | AGENTS.md › Commands                                                      |

## Out of scope

SC.17.1 (#1300) and SC.17.2 (#1301), as the Spec says.

## Deviations

- `heights.test.ts` and `system.test.ts` pin the old `--range-height` and token count. Both tests change, and the table lists them.
- `layoutPx['slider-thumb']` stays 28, because `size.control-small` resolves to 28px in the typed module.
- The `tokens.md` line is "The Design System needs numeric `@dsCard` sizes.", because the Spec's text passes the file's 860-word budget.
- `MapFrame` puts `PhoneCredits` in its `Dock` and moves the sea layer to `Sea`, because the function passed the 60-line lint cap.
- The row-card test checks the row inside `PREVIEW_PAD` and the ring inside the card, in place of D15's bounds, because `reach` cancels in those bounds.
