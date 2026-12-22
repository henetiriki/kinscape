# Plan: B1623: On a phone, X leaves the map sheet open with a white gap

- **Spec:** #1623
- **Requirement IDs:** [NFR-05](../../docs/requirements.md#nfr-05), [MAP-07](../../docs/requirements.md#map-07), [PIN-02](../../docs/requirements.md#pin-02), [PIN-10](../../docs/requirements.md#pin-10)
- **Status:** draft

## Approach

On a phone, the details of the Map date sheet are one of three parts (`detailsOf` in `features/map/components/MapShell.tsx`):

- the Pin popup (`pinProp` in `app/@map/MapWithPins.tsx`);
- the ocean list (`OceanPopup` in `app/@map/useOceanList.tsx`);
- the point of a tap (`PointDetails`, drawn by the shell).

Each X removes its part and leaves `sheetExpanded` true. `.sheet[data-expanded]` keeps the expanded height (`BottomSheet.module.css`), so the empty space shows white.

The fix gives the X of each part a call that folds the sheet. Only the X folds it (D2). The shell cannot tell an X from other closes of the open Pin: Esc, a Map date that hides the Pin and a search pick all call the same `close`. So the shell gives the fold to the popup (D3):

1. `PinProp.popup` gets a fourth, optional parameter `fold`. The shell passes `() => setSheetExpanded(false)` on the `inline` call only. The floating call passes none.
2. `pinProp` gives the inline `OpenPinPopup` an `onClose` that calls `close`, then `fold`. "Edit", "Add a pin here" and the Place line keep the plain `close`; the inline form does not draw them.
3. `OceanPopup` calls `fold` in its `onClose`, after `close` and before the focus move.
4. `PointDetails` in `detailsOf` gets an `onClose` that clears `tapped` and folds the sheet.

The collapsed sheet then shows the date stepper only, as `main` draws it (D1).

## Decisions

**D1 · Play in the collapsed sheet** · Decides: PO

The Bug says that the collapsed sheet "shows only the date stepper and Play". `design/topics/layout.md` says the same. On `main`, `Dock` in `MapShell.tsx` gives `DateDock` no `onPlay`, so the phone sheet draws no Play. Only the board frame `app/screens/map-frame.tsx` passes one.

- **A.** The X folds the sheet to what `main` draws: the date stepper. The plan adds no Play. No extra cost.
- **B.** Add Play to the phone sheet in this Bug. The app has no playback, so this needs a new Spec first.
- **Other:** your own.

Recommended: A, because playback is a separate feature, and the Bug is about the white gap.

**D2 · Which closes fold the sheet** · Decides: PO

The Bug names the X. Other actions also remove the details: Esc, a Map date that hides the open Pin, the Pins row switched off, and a search pick. Today each leaves the sheet as it is. `MapShell.tsx` says why for a Pin: "a close leaves it open under the finger".

- **A.** Only the X folds the sheet. Each other close leaves the sheet as it is. The slider stays under the finger while the Map date moves. No extra cost.
- **B.** Each close that leaves no details folds the sheet. A drag of the slider that hides the open Pin then folds the sheet, and the slider goes away under the finger. This needs an effect on the details and a guard for the drag.
- **Other:** your own.

Recommended: A, because B hides the slider during a drag.

**D3 · How the X reaches the shell** · Decides: Tech lead

The Pin popup and the ocean list come from the caller of `MapShell`. Their X calls the caller's `close`.

- **A.** `PinProp.popup` gets an optional fourth parameter `fold`, which the shell passes on the inline call. Each caller's inline X calls it. The two `popup` builders and one test check change.
- **B.** `popup` takes one options object (`{ fold?, place? }`) in place of `place`. The floating call and each test call that gives a place also change.
- **C.** The details box of `SheetDock` folds the sheet on a click of a button named "Close" inside it. No caller changes, but the fold depends on a label.
- **Other:** your own.

Recommended: A, because it types the fold and changes the fewest callers. B loses little but changes more tests.

## Alternatives considered

- **Fold in `useClosePin` or in `onClosePin`.** These also run for Esc and for a Map date that hides the Pin, so D2 A rules them out.

## Files that change

| File                                                  | Origin  | New / changed | What                                                                                                                     |
| ----------------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `features/map/components/MapShell.tsx`                | planned | changed       | `PinProp.popup` takes `fold`. `detailsOf` passes it to the inline popup, and the `PointDetails` close folds the sheet    |
| `app/@map/MapWithPins.tsx`                            | planned | changed       | `pinProp` gives the inline popup an `onClose` that calls `close`, then `fold`                                            |
| `app/@map/useOceanList.tsx`                           | planned | changed       | `OceanPopup` takes `fold` and calls it in `onClose`                                                                      |
| `features/map/components/__tests__/MapShell.test.tsx` | planned | changed       | The `popup` call check expects the fourth argument. New tests: the point X folds the sheet; the `fold` argument folds it |
| `app/@map/__tests__/MapWithPins.test.tsx`             | planned | changed       | New test: the inline X closes the Pin and calls `fold`                                                                   |
| `app/@map/__tests__/useOceanList.test.tsx`            | planned | changed       | New test: the inline X of the list calls `fold`                                                                          |
| `e2e/pins.spec.ts`                                    | planned | changed       | New phone test: a tap on a Pin, then Close, folds the sheet to 128px                                                     |

## Order of work

1. Write the failing tests in `MapShell.test.tsx`, `MapWithPins.test.tsx` and `useOceanList.test.tsx`.
2. Add `fold` to `PinProp.popup` and to `detailsOf`.
3. Call `fold` from the inline X in `pinProp` and `OceanPopup`.
4. Add the e2e test.

## Risks

- **Focus after the X.** The X goes away with its part, so the focus falls to the page. This is true on `main` too. The ocean list X still moves the focus to the ocean group.

## Proof

| Acceptance check                                           | Proven by                                                                                            |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| The X of the Pin popup closes it and folds the sheet       | New `MapWithPins.test.tsx` and `MapShell.test.tsx` tests; new `e2e/pins.spec.ts` phone test          |
| The X of a tapped point clears it and folds the sheet      | Changed "clears the point from Close" test in `MapShell.test.tsx`                                    |
| The X of the ocean list closes it and folds the sheet      | New `useOceanList.test.tsx` test                                                                     |
| The grabber still expands and collapses the sheet          | `MapShell.test.tsx` › "folds the date sheet with `foldSheet`"; `e2e/map-phone.spec.ts` grabber tests |
| A new tap on a Pin or on empty map still expands the sheet | `MapShell.test.tsx` › "expands the sheet when a Pin opens", "shows the point … and expands it"       |
| The Person sheet still closes as it does now               | `app/@map/__tests__/personPanel.test.tsx`, unchanged; no Person sheet file changes                   |

## Out of scope

- Play in the phone sheet (D1).
- Closes other than the X (D2).

## Deviations
