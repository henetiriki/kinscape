# Plan: C1679: Close the "No pins" and "No borders" cards on the map

- **Spec:** #1679
- **Requirement IDs:** [MAP-03](../../docs/requirements.md#map-03), [EXP-03](../../docs/requirements.md#exp-03), [NFR-05](../../docs/requirements.md#nfr-05), [NFR-06](../../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

**The card.** `NoticeCard` takes an optional `onClose`. With it, the `.head` row ends with a `close` `IconButton` named "Close", as `PopupTop` in `PinPopup.tsx` draws it. Its `.close` class composes `close` from `PinPopup.module.css`, as `PersonPanel.module.css` does. `.text` has `flex: 1`, so the text wraps before the button and never runs under it. The `IconButton` is 40px with the 44px `hitArea`. Without `onClose`, the card draws as it does now. The card still takes no focus when it shows.

**The map.** `useShellState` in `MapShell.tsx` holds `closed: { borders: boolean; pins: boolean }`, both `false` at the start. It is React state only, so a reload and a new shell clear it. `MapHost.tsx` drops the map on each route but `/` and `/people`, so sign-out starts a new shell. Under `/people` the shell stays mounted, so a closed card stays closed.

`noticeOf` keeps its order: loading, then borders, then Pins.

- On a date with no borders, a closed borders card gives no card. This holds even if the Pins card would show.
- On a date with borders, `pinsNoticeOf` gives no card if `closed.pins` is true.
- `NoBordersNotice` and `NoPinsNotice` each pass `onClose` to `NoticeCard`. Each Close sets only its own key.
- "Jump to" and "Clear filters" do not change `closed`.

**The focus.** Each Close also adds one to a `dateFocus` count in `useShellState`, as `closes` does for `useFocusTab`. A `useFocusDate` effect runs after the commit and calls `focusDate()`. `focusDate` focuses the first of these that exists:

1. `input[type="range"][aria-label="Map date"]`: the desktop dock, or the expanded phone sheet;
2. the enabled Back button in the `[aria-label="Map date"]` box;
3. Forward in that box, because Back is disabled on 1 January 1652.

The desktop dock `section` and the phone `BottomSheet` both carry the name "Map date". The slider shows in the sheet only while it is expanded.

**The design system.** The `NoticeCard` card gets a sample `NoticeCard · close`: the "No pins in 1901" card with one "Jump to 1898" action and Close. A card's `handlers` reach each of its states, so the sample names `onClose` in its own `handlers` (D1). `react-18-cases.tsx` gets the matching case. The two boards pass `onClose: () => {}` to `K.NoticeCard` on the "No pins in 1901" card. `design/topics/feedback.md` names Close in the "No pins on this date" row. It gets a "No borders on this date" row with the title, the line, "Jump to {year}" and Close. The "Notice card" bullet of `design/topics/components.md` names Close (D2).

**The tests that find "Close" on the whole page.** At 1850 the borders card shows in `fixture-ocean-list.spec.ts`. Lines 37 and 42 search in `page.getByRole('dialog')`. Line 211 of `fixture-search.spec.ts` searches in the `Maria Rossouw` dialog.

## Decisions

**D1 · One Close sample on the NoticeCard card** · Decides: Tech lead

`previewHtml` in `lib/design/cards.mts` gives each name in `Card.handlers` a no-op on every state. A `State` in `lib/design/types.ts` has no `handlers`; only a `Slot` has. "What to change" asks for one sample with Close. The other samples must look as they do now. No related issue holds a value for this.

- **A.** Add an optional `handlers` to `State`. `previewHtml` gives it to that state alone, as `make` does for a slot. The new sample names `onClose`. Cost: about six lines in `cards.mts` and `types.ts`, and one test in `cards.test.ts`.
- **B.** Set `handlers: ['onClose']` on the `NoticeCard` card. Each of the seven samples draws Close, the loading sample too. Each case in `react-18-cases.tsx` gets `onClose`. Cost: no tooling change. The card image then shows a Close that the People pages never draw.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The "Notice card" bullet** · Decides: Tech lead

The `NoticeCard` card names `design: ['Notice card']`, so its README holds that bullet of `design/topics/components.md`. The bullet reads "an icon, a `type.title` title and one line of help, plus up to two buttons". "What to change" edits only `design/topics/feedback.md`.

- **A.** Add one sentence: "An optional Close icon button sits 8px up and right, as in the Pin popup." Cost: one line, in the same design system run.
- **B.** Leave the bullet as it is. Cost: none. The README of the card does not name Close.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Size** · Decides: Tech lead

The diff is about 650 counted lines, close to the 660 cap of `scripts/pr-checks.mts`. Most of them are in `MapShell.test.tsx` and the new e2e spec.

- **A.** Accept the size. Cost: one review of about 650 lines.
- **B.** Split the Spec: the `NoticeCard` Close and its sample in one Chore, the map state and the focus in another. Cost: a second plan, and a second design system run for `feedback.md` and the boards.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                      | Origin  | New / changed | What                                                                                       |
| --------------------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------ |
| `app/components/feedback/NoticeCard.tsx`                  | planned | changed       | `onClose`; Close `IconButton` at the end of `.head`; doc comment                           |
| `app/components/feedback/NoticeCard.module.css`           | planned | changed       | `.close` composes `close` from `PinPopup.module.css`                                       |
| `app/components/feedback/__tests__/NoticeCard.test.tsx`   | planned | changed       | Close only with `onClose`; a press calls it; no focus at mount                             |
| `features/map/components/NoPinsNotice.tsx`                | planned | changed       | `onClose` prop                                                                             |
| `features/map/components/__tests__/NoPinsNotice.test.tsx` | planned | changed       | Close calls `onClose`                                                                      |
| `features/map/components/MapShell.tsx`                    | planned | changed       | `closed`, `dateFocus`, `useFocusDate`, `focusDate`; `NoBordersNotice` Close; `noticeOf`    |
| `features/map/components/__tests__/MapShell.test.tsx`     | planned | changed       | Each closed card, the card order, Jump and Clear, the focus targets, no Close when loading |
| `lib/design/types.ts`                                     | planned | changed       | `State.handlers` (D1)                                                                      |
| `lib/design/cards.mts`                                    | planned | changed       | `previewHtml` gives `state.handlers` (D1)                                                  |
| `lib/design/__tests__/cards.test.ts`                      | planned | changed       | A state handler reaches its own state only (D1)                                            |
| `lib/design/states.mts`                                   | planned | changed       | `NoticeCard · close`; the card `height`                                                    |
| `lib/design/__tests__/react-18-cases.tsx`                 | planned | changed       | The `NoticeCard · close` case                                                              |
| `e2e/gallery-looks.spec.ts`                               | planned | changed       | Close in `NoticeCard · close` has a 44 × 44 hit area and covers no text                    |
| `design/topics/feedback.md`                               | planned | changed       | Close in the Pins row; the borders row                                                     |
| `design/topics/components.md`                             | planned | changed       | Close in the "Notice card" bullet (D2)                                                     |
| `design/canvas/project/Map.dc.html`                       | planned | changed       | `onClose` on the "No pins in 1901" card                                                    |
| `design/canvas/project/Map-phone-states.dc.html`          | planned | changed       | `onClose` on the "No pins in 1901" card                                                    |
| `e2e/fixture-notice-close.spec.ts`                        | planned | new           | The browser checks of _Proof_                                                              |
| `e2e/fixture-ocean-list.spec.ts`                          | planned | changed       | Close at lines 37 and 42 in the list dialog                                                |
| `e2e/fixture-search.spec.ts`                              | planned | changed       | Close at line 211 in the Person sheet                                                      |

## Order of work

1. Build the code and test rows, test first. A CI build may build these rows. It then asks in the PR for the steps below and leaves the PR a draft.
2. Run `npm run design-system`.
3. Run `/publish-design-system`.
4. Run "Updating the install" (4.1 to 4.6).
5. Run "Refreshing the canvas copy" (5.1 to 5.5). In 5.4, `npm run design:export` prints "No snapshot changed".
6. Step 6 does not run, because the boards show the change.
7. Run step 7 (7.1 to 7.5) for `Map.dc.html` and `Map-phone-states.dc.html`. Then run the workflow Design: Render snapshots once.

The tech lead, or a local session that the tech lead starts, runs steps 3 to 5 and step 7 ([design-system rule](../../.claude/rules/topics/scope.md#design-system)).

## Risks

- Some unit tests search for "Close" on the whole screen: `MapShell.test.tsx` lines 920, 1207, 1269, 1283 and 1525, `MapWithPins.test.tsx` lines 917 and 1588, `useOceanList.test.tsx` and `useAddPin.test.tsx`. A test whose date shows a notice card then finds two buttons. The build limits each lookup that fails to its own panel, with an `additional` row.
- `map-phone.spec.ts:47` measures the first "Close". A 40px Close still passes the 40px check.
- A board that draws `onClose` before step 4 installs the new bundle shows no Close. Step 7 runs after step 5.

## Proof

| Acceptance check                                        | Proven by                                                                  |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| Close removes the Pins card; the Pins row reads 0 of n  | `MapShell.test.tsx`; `fixture-notice-close.spec.ts` at 1950                |
| A closed Pins card stays away on dates and filters      | `MapShell.test.tsx`                                                        |
| People and back keeps it closed; a reload shows it      | `fixture-notice-close.spec.ts`                                             |
| A closed borders card at 1850 gives no card             | `MapShell.test.tsx`; `fixture-notice-close.spec.ts`                        |
| Borders closed, a date with borders shows the Pins card | `MapShell.test.tsx`                                                        |
| Pins closed, a date with no borders shows that card     | `MapShell.test.tsx`                                                        |
| Enter on Close focuses the slider; right arrow steps    | `MapShell.test.tsx` (focus); `fixture-notice-close.spec.ts` (Enter, arrow) |
| Phone: Back, Forward on 1652, slider when expanded      | `MapShell.test.tsx`; `fixture-notice-close.spec.ts` (collapsed sheet)      |
| No Close on the loading, People and Pin form cards      | `NoticeCard.test.tsx`; `MapShell.test.tsx` (loading)                       |
| 360px phone: 44 × 44 target, no text under it           | `fixture-notice-close.spec.ts` with `hitsControl`; `gallery-looks.spec.ts` |
| The three snapshots show Close                          | The Design: Render snapshots run, and the `design` job                     |
| Steps 2 to 7 are done                                   | The PR's step 7 list and the workflow run                                  |
| The `ds/kinscape/` sha256 values match                  | Step 4.6 and step 5.2 reports                                              |
| 5.4 `design:export` passes with only those changes      | The step 5.4 output                                                        |

## Out of scope

- No board draws the "No borders are mapped" card. `feedback.md` is its design.
- Esc closes no card, and Close changes no other `NoticeCard` page.

## Deviations

- Big: #1679 and step 5.4 allow only three snapshots to change, but `design:export` rewrites 48. The new bundle moves CSS declarations and renames the `NoticeCard` classes. Only the three JPGs change.
- The local export did not run on the edited boards (step 7.2). The tech lead left the snapshots to CI.
- `NoticeCard` card `height` is 820.
- `NoPinsNotice.test.tsx` lists action buttons with a helper that skips Close.
