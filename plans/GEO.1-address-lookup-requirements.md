# Plan: GEO.1: Requirements for address lookup and Unmapped pins

- **Spec:** #1506
- **Requirement IDs:** [PIN-01](../docs/requirements.md#pin-01), [PIN-10](../docs/requirements.md#pin-10), [NFR-08](../docs/requirements.md#nfr-08)
- **Status:** approved

## Approach

The build edits two docs and no code. It writes each text of the Spec word for word, with the D1 answer in PIN-10. Each table row stays one line, so each rule of PIN-10 is a sentence in its cell.

Texts that the build writes in `docs/requirements.md`:

1. **PIN-01 (line 121).** The cell becomes: "Create a pin by clicking the map, searching the Places of the Tree by their Place names (delivered with [EXP-04](#exp-04)), looking up an address with an outside service and picking one of its suggestions, or typing coordinates; then choose the person, date and event type. The app never saves a Place that the user did not pick".
2. **PIN-10 (line 130).** The cell becomes: "A Pin with no known place takes the Place of the Person's previous Pin with a Place, in date order. If no earlier Pin has a Place, it takes the Place of the next Pin with a Place. Both cases mark the Place as inferred and replaceable. A Pin with an inferred Place shows no jurisdiction chain. The inferred Place changes when the Person's other Pins change. The app stores no inferred Place. If the Person has no Pin with a Place, the Pin is an Unmapped pin. The map shows each Unmapped pin of the Tree in one group off the south-west coast," and then the text of D1. The priority stays Could.
   - D1 A text: "while the Map date is inside its dates".
   - D1 B text: "on each Map date on which [EXP-01](#exp-01) shows a Pin with its date and event type".
3. **NFR-08 (line 279).** The cell becomes: "Licence and attribution recorded for every basemap and boundary source and the address lookup service, and shown in the app".
4. **Key concepts (line 44).** The Pin meaning becomes "A person tied to a place, or to no known place ([PIN-10](#pin-10)), for a date or date range, with an event type and sources". A new row follows it: "Unmapped pin", "A Pin with a date and no Place, whose Person has no Pin with a Place ([PIN-10](#pin-10))".
5. **Data model (line 190).** The Pin notes cell becomes "Place id is optional ([PIN-10](#pin-10))".
6. **Acceptance checks of _People and pins_.** The three checks of Spec item 6 follow line 143, in that order. Each check has a blank line before it, as the present checks do.

Texts that the build writes in `docs/glossary.md`:

7. **Pin (line 23).** The meaning becomes "A Person tied to a Place, or to no known Place, for a date or date range".
8. **Unmapped pin.** A new row between Tree and Viewer: "A Pin with a date and no Place, whose Person has no Pin with a Place", defined in `[Key concepts](requirements.md#key-concepts)`.

After the edits, `npm run format` sets the table widths.

## Decisions

**D1 · The Map dates of an Unmapped pin** · Decides: PO

The Spec says that the ocean group shows an Unmapped pin "while the Map date is inside its dates". On `main`, a point event (birth, marriage, death) shows in a window around its date (EXP-01, `EVENT_WINDOW_YEARS` = 5 in `lib/domain/pins/shown.mts`). A birth Unmapped pin of 1850 then counts at 1852 on `main`'s rule, but not by the Spec text. #1515 (GEO.10) counts "a birth Unmapped pin … in the window of EXP-01 around its date". #1512 (GEO.7) shows a Pin with an inferred Place "with the date rule of each other Pin (EXP-01, PIN-04)".

- **A.** Keep the Spec text: "while the Map date is inside its dates". This changes the window check of #1515, and the date rule of #1512 for an Unmapped pin.
- **B.** Write "on each Map date on which [EXP-01](#exp-01) shows a Pin with its date and event type". The build rewords Behaviour item 2 of #1506. The new acceptance check of a residence Pin from 1840 to 1855 stays true.
- **Other:** your own.

**Answer: B** (@henetiriki)

**Reversal of RQ.5 D1.** This plan reverses [D1 of RQ.5](RQ.5-people-pins-and-dates.md#decisions) for PIN-10 (#878). RQ.5 D1 said that a Pin with no Pin with a Place is not a Pin and stays a note on the Person. PIN-10 now makes it an Unmapped pin. PIN-10 also changes "previous Pin" to "previous Pin with a Place".

## Alternatives considered

- Put the PIN-10 rules in a list under the _Pins_ table. Rejected: each other requirement keeps its whole text in its row, and the Spec places the rules in PIN-10.

## Files that change

| File                   | New / changed | What                                                                   |
| ---------------------- | ------------- | ---------------------------------------------------------------------- |
| `docs/requirements.md` | changed       | PIN-01, PIN-10, NFR-08, Key concepts, Data model Pin row, three checks |
| `docs/glossary.md`     | changed       | Pin meaning, new Unmapped pin row                                      |

## Order of work

1. Edit `docs/requirements.md`: items 1 to 6.
2. Edit `docs/glossary.md`: items 7 and 8.
3. Run `npm run format`, then the checks of [Commands](../AGENTS.md#commands).
4. Compare `git diff -w origin/main` with each item, and check that no other requirement changed.

## Risks

- The new PIN-10 cell is the longest of the _Pins_ table, so `npm run format` widens each row of that table. Review the diff with `git diff -w`, as only the edited rows change words.
- "A Pin with a Place" means a Pin with its own Place. The app stores no inferred Place, so a Pin with an inferred Place never gives its Place to another Pin, as #1512 item 2 says.
- EXP-05 gives each Person panel row the chain of PIN-05. The PIN-10 exception covers it, as the Spec's concern on PIN-05 says. #1517 builds the rows with no chain.
- No code reads the PIN-10 text or the Pin meaning. `git grep` finds only the old plan `plans/RQ.5-people-pins-and-dates.md`, which stays as history.

## Proof

| Acceptance check                                                      | Proven by                                                                          |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| PIN-01 lists address lookup and the picked-Place rule                 | Review of PIN-01                                                                   |
| PIN-10 gives the previous, next, inferred and chain rules             | Review of PIN-10                                                                   |
| PIN-10 stores no inferred Place and names the ocean group             | Review of PIN-10                                                                   |
| PIN-10 drops the "can't be a Pin" and note text                       | Review of PIN-10                                                                   |
| NFR-08 names the address lookup service                               | Review of NFR-08                                                                   |
| Key concepts and glossary have the same Pin and Unmapped pin meanings | Review; `scripts/__tests__/doc-links.test.ts` and `requirement-links.test.ts` pass |
| Data model Pin notes say that the Place id is optional                | Review of line 190                                                                 |
| Three new checks follow the last check, in order                      | Review of _People and pins_                                                        |
| Each other requirement keeps its text                                 | `git diff -w origin/main` shows only the rows of items 1 to 8                      |
| `npm run words` and `npm run format:check` pass                       | Both commands                                                                      |

## Out of scope

- The lookup port and Photon: GEO.3 (#1508). Each screen and look: GEO.2 (#1507) and GEO.4 to GEO.12.
- PIN-05, EXP-05 and _Build milestones_ keep their text.

## Deviations

- The build split long sentences of PIN-01, PIN-10, NFR-08 and three new checks to follow STE. It uses "search for" in place of "look up". The meaning is the same as the Spec text.
