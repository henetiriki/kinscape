# Plan: B1681: The "/" and arrow key shortcuts on the screen do not work

- **Spec:** #1681
- **Requirement IDs:** [NFR-06](../../docs/requirements.md#nfr-06), [EXP-04](../../docs/requirements.md#exp-04), [NFR-01](../../docs/requirements.md#nfr-01), [PPL-01](../../docs/requirements.md#ppl-01)
- **Status:** approved

## Approach

One guard decides if a page shortcut may take a key. Both the `/` key and the date keys use it.

- **The guard.** A new `app/components/foundation/shortcut.ts` exports `takesShortcut(event, owner)`. It returns false in these cases:
  - Alt, Ctrl or Cmd is down;
  - another handler took the key (`defaultPrevented`);
  - the target is a text field;
  - `owner` is inside an `[inert]` part.

  The text-field selector moves here from `TextField.tsx`. It keeps `select`, `textarea` and `[contenteditable]`. It drops each `input` type that takes no text: `button`, `checkbox`, `color`, `file`, `image`, `radio`, `range`, `reset` and `submit`.

- **`/`.** `useShortcutFocus` in `TextField.tsx` calls `takesShortcut(event, input.current)`. The slider, the option groups and the checkboxes then pass the key. On People, `MapHost` makes the hidden map `inert`. Its search field then skips the key and does not cancel it, so "Find a person" gets it.
- **Date keys.** A new hook `features/map/components/useDateKeys.ts` adds one `keydown` listener on `document`. `DesktopDock` calls it with a ref on its `section` and a step function. `SheetDock` does not call it, so the phone form has no date keys. The listener does these steps:
  1. It takes `event.code` `Comma` as −1 and `Period` as +1 (D2). Each other key ends the step.
  2. It ends the step if `takesShortcut(event, dock)` is false. On People the dock is inside the `inert` host, so the Map date stays.
  3. It ends the step if the page holds `dialog[open]` or `[role=menu]`. An open modal or Account menu owns the keys, also when the focus fell to `body`.
  4. It cancels the key and calls `onChange(stepDay(day, precision, sign × steps, lastDay))`. `steps` is 10 with Shift, else 1.

  `stepDay` clamps to 1652-01-01 and to today (D1), as the Back and Forward buttons do. The listener calls the same `onChange` as the slider, so a held key only sets filters (NFR-01).

- **Ten steps.** `SHIFT_STEPS` moves from `DateSlider.tsx` to `lib/domain/map/map-date.mts` as `BIG_STEP`. The slider and the hook import it.
- **Hint.** `DateKeyHints` shows `,` `.` "1 {precision} · with" `Shift` "×10". Its doc comment names the page keys.
- **Slider.** `aria-keyshortcuts` becomes `, . Shift+, Shift+. Shift+ArrowLeft Shift+ArrowRight`. The slider's own arrow-key code stays.

`TextField` and `DateDock` are in `CONTROLS`, so the change is a design system input. No board draws the hint by hand, so no board changes.

## Decisions

**D1 · Where Shift and the comma key stop near 1652** · Decides: Tech lead

The Bug says that the key "stops at the first date of the slider". It does not say which date that is. At Year, the Back button moves 1655-05-06 to 1652-01-01 (`stepDay`, `MIN_DAY`). Shift+`←` on the slider moves it to 1652-05-06 (`dayFromSlider` keeps the month and the day).

- **A.** Use `stepDay`. Shift and the comma key at 1655-05-06 give 1652-01-01, as the Back button does.
- **B.** Use the slider step. The same key gives 1652-05-06. The hook moves the slider value and calls `dayFromSlider`, as the slider does.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Which key presses count as the comma and full stop keys** · Decides: Tech lead

With Shift, the comma key types `<` on a US keyboard and `;` on a German keyboard. The Bug names only the German case.

- **A.** Match the physical key: `event.code` `Comma` or `Period`. The same keys work with and without Shift on US and German keyboards. On a French AZERTY keyboard, the keys labelled `,` and `.` sit elsewhere and do nothing.
- **B.** Match `event.key` `,` or `.` without Shift, and `event.code` with Shift. On AZERTY the labelled keys then work without Shift, and Shift works on other keys.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The #1679 row of _Must not break_** · Decides: Tech lead

The row says that Close on a notice card gives the slider the focus. `main` has no Close on a notice card. #1679 is open, and its approved plan PR #1680 holds no code yet. This Bug changes no notice card and no focus code.

- **A.** Build now. If #1679 is on `main` at build time, `MapShell.test.tsx` proves the row. If not, the PR names the row as not proven.
- **B.** Add #1679 as a blocker of #1681. The build waits for #1679.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Detect an open modal with `dialog:modal`. `dialog[open]` needs no `:modal` support in jsdom, and `Modal` is the only `<dialog>` user.

## Files that change

| File                                                    | Origin  | New / changed | What                                                                                                                                          |
| ------------------------------------------------------- | ------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/components/foundation/shortcut.ts`                 | planned | new           | `takesShortcut(event, owner)` and the text-field selector                                                                                     |
| `app/components/foundation/__tests__/shortcut.test.ts`  | planned | new           | Each case of the guard: modifiers, a cancelled key, each input type, `select`, `textarea`, `[contenteditable]`, an inert owner                |
| `app/components/forms/TextField.tsx`                    | planned | changed       | `useShortcutFocus` calls `takesShortcut`; `TYPES_TEXT` goes                                                                                   |
| `app/components/forms/__tests__/TextField.test.tsx`     | planned | changed       | `/` focuses the field from a slider, a radio button and a checkbox; an inert field skips the key and leaves it uncancelled for a second field |
| `lib/domain/map/map-date.mts`                           | planned | changed       | Export `BIG_STEP = 10`                                                                                                                        |
| `features/map/components/useDateKeys.ts`                | planned | new           | The `document` listener of the date keys                                                                                                      |
| `features/map/components/DateDock.tsx`                  | planned | changed       | `DesktopDock` takes a ref on its `section` and calls `useDateKeys`                                                                            |
| `features/map/components/__tests__/DateDock.test.tsx`   | planned | changed       | The date-key acceptance checks of the Proof table // NFR-06                                                                                   |
| `features/map/components/DateKeyHints.tsx`              | planned | changed       | The keys `,` `.`; the doc comment                                                                                                             |
| `features/map/components/__tests__/DateParts.test.tsx`  | planned | changed       | "says what the arrows do" checks the keys `,` `.` and `Shift`, and the text "1 month · with Shift×10"                                         |
| `features/map/components/DateSlider.tsx`                | planned | changed       | Import `BIG_STEP`; the new `aria-keyshortcuts`                                                                                                |
| `features/map/components/__tests__/DateSlider.test.tsx` | planned | changed       | Checks the `aria-keyshortcuts` value                                                                                                          |
| `e2e/date-dock.spec.ts`                                 | planned | changed       | A new test: `.` and Shift+`,` from the map, the slider and Month; `/` from the slider, Month and a layer checkbox                             |
| `e2e/navigation.spec.ts`                                | planned | changed       | A new desktop test: `/` on People after a move from the map, and after a direct load; a date key on People leaves the Map date                |

## Order of work

1. Write the unit tests and the two e2e tests. Run the unit tests on `main`. Paste the failing lines in Evidence.
2. Add `shortcut.ts`, and move `TextField` to it.
3. Add `BIG_STEP`, `useDateKeys`, the hint and the slider attribute.
4. Run the checks of the CI build row in [Checks per run](../../.claude/rules/topics/tests.md#checks-per-run). Run `npm run e2e:seeded -- e2e/date-dock.spec.ts e2e/navigation.spec.ts`.
5. Run steps 2 to 6 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system):
   1. The CI build runs step 2, `npm run design-system`.
   2. The [design-system rule](../../.claude/rules/topics/scope.md#design-system) gives steps 3 to 5 to the tech lead or a local session that the tech lead starts. The CI build asks for them in the PR and leaves the PR a draft.
   3. That session runs step 6. If the `design` or `gallery` job fails, it runs the workflow Design: Render snapshots.

## Risks

- A listener on `document` also fires on a board that renders `DateDock`. A board has no key input, so no Map date changes.

## Proof

| Acceptance check                                                 | Proven by                                                                                                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Search 1: `/` from the slider, an option or a checkbox           | `TextField.test.tsx`; `e2e/date-dock.spec.ts`                                                                          |
| Search 2 and 3: `/` on People                                    | `e2e/navigation.spec.ts`                                                                                               |
| Search 4: `/` in a text field                                    | `TextField.test.tsx`, "focuses the field on its shortcut unless a text input has focus"                                |
| Map date 1 to 3, 5: the steps, the units and the focus states    | `DateDock.test.tsx`; `e2e/date-dock.spec.ts`                                                                           |
| Map date 4: German Shift+comma                                   | `DateDock.test.tsx`: `code: 'Comma'`, `key: ';'`, Shift                                                                |
| Map date 6: the stops                                            | `DateDock.test.tsx`, with the D1 answer                                                                                |
| Map date 7 to 9: a text field, a menu, a modal, a modifier       | `DateDock.test.tsx`; `shortcut.test.ts`                                                                                |
| Map date 10: a key on People                                     | `e2e/navigation.spec.ts`                                                                                               |
| Map date 11: the phone form                                      | `DateDock.test.tsx`, with `sheet`                                                                                      |
| Hint 1 and 2                                                     | `DateParts.test.tsx`; `DateSlider.test.tsx`                                                                            |
| Design system 1 and 2                                            | The tech lead's local session                                                                                          |
| Design system 3: the 80 snapshots, the JPGs, the `DateDock` card | The `design` and `gallery` jobs after Design: Render snapshots                                                         |
| Design system 4: no board edit                                   | No board is in _Files that change_                                                                                     |
| NFR-06, #262: the slider arrows                                  | `DateSlider.test.tsx`                                                                                                  |
| NFR-06, #134 and #1392: the option groups                        | `e2e/date-dock.spec.ts`, "keyboard: Space on the checkbox, Tab order, arrows in Precision"; `e2e/fixture-pins.spec.ts` |
| MapLibre keys                                                    | The new `e2e/date-dock.spec.ts` test presses `←` on the map                                                            |
| #186 and #280: Esc                                               | `SearchBar.test.tsx`; `e2e/date-dock.spec.ts`, "Esc after Tab restores the date and clears the error"                  |
| #262: no hints on the phone sheet                                | `DateDock.test.tsx`, "shows the phone sheet collapsed without slider, precision, speed, Jump to or hints"              |
| NFR-01: a held key                                               | The hook calls the slider's `onChange`; the `@perf` e2e tests                                                          |
| PPL-01: the hidden map takes no focus                            | `e2e/navigation.spec.ts`, "the map is hidden from the keyboard and screen readers on People"                           |
| #1679: Close, then `→` on the slider                             | D3                                                                                                                     |

## Out of scope

- `/` while a modal is open. The Bug asks only for the date keys there.

## Deviations

- The e2e test focuses the map canvas with `focus()`, not a click: a Pin marker covers the canvas centre.
- The workflow changed 86 snapshots, not 80. The 6 phone snapshots show only the new `aria-keyshortcuts` of the slider, not the hint.
- The copy step changed `ds/kinscape/components/bundle.js`. The CI build did not commit it.
- The `/` check after a direct load of People presses until the field has the focus, and the test is `test.slow()`. CI failed twice: `settled` returns before the 2000-row list hydrates, and the key listener starts with the hydration.
- The modal and menu guard reads the document, not `event.target`. A review found that a key with the focus on `body` passed the target check.
