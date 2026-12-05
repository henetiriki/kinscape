# Plan: RQ.5: People, Pins and dates

- **Spec:** #1339
- **Requirement IDs:** [PPL-01](../docs/requirements.md#ppl-01), [PPL-02](../docs/requirements.md#ppl-02), [PIN-02](../docs/requirements.md#pin-02), [PIN-04](../docs/requirements.md#pin-04), [PIN-07](../docs/requirements.md#pin-07), [PIN-10](../docs/requirements.md#pin-10), [NFR-10](../docs/requirements.md#nfr-10)
- **Status:** approved

## Approach

The build edits only `docs/requirements.md`. It changes no code ([Intent #1336](https://github.com/henetiriki/kinscape/issues/1336) › Constraints). Each item below gives the new text. The build copies it, then runs `npm run format`. Each new line follows the STE rules of `.claude/rules/topics/writing.md`.

1. **Fuzzy date row** (Key concepts): "A genealogical date in GEDCOM text, with a qualifier: exact, ABT, BEF, AFT, BET…AND, FROM…TO, EST or CAL. A date is a day, a month or a year". The 8 qualifiers are the `Qualifier` union of `lib/domain/dates/types.ts`.
2. **PIN-04**: "Fuzzy dates follow GEDCOM conventions: exact, ABT, BEF, AFT, BET…AND, FROM…TO, plus EST (estimated) and CAL (calculated). A date is GEDCOM text, such as `14 MAR 1850`, `MAR 1850` or `1850`". The three forms are the forms that `parseDate` in `lib/domain/dates/fuzzy-date.mts` reads.
3. **FuzzyDate paragraph** (_Data model_). Replace it with this text:

   > **FuzzyDate** is stored as: qualifier, date 1, date 2 (for BET and FROM), precision (day, month or year), and a span of whole days since 1652-01-01. The span is half-open like every validity interval: from its first day up to but not including the day after its last day. Each date filter uses the span, so the app queries 'ABT 1850' and 'BET 1848 AND 1852' the same way as a Boundary version. Each qualifier sets the span (`lib/domain/dates/fuzzy-date.mts`):
   >
   > - An exact date, BET…AND and FROM…TO span their stated period.
   > - ABT, CAL and EST span the stated period and 2 years before and after it (`NEAR_YEARS`).
   > - BEF spans the 50 years before the stated period, and AFT spans the 50 years after it (`FAR_YEARS`).
   >
   > A Pin's span starts no earlier than the first day of its Person's birth and ends no later than the last day of the death (`lib/domain/pins/span.mts`).

4. **PIN-02**: "Pin fields: person, place, address as recorded (verbatim), event type, fuzzy date or date range, sources, notes. A Pin shows the precision of its Place: street address, building, erf, farm, suburb, town or city, district, province or approximate". The Place row of _Data model_ keeps `precision`. The 9 values are `PLACE_PRECISIONS` in `lib/domain/places/schemas.mts`.
5. **PPL-02**: add "A Person's birth and death, and a spouse Relationship's marriage and divorce dates, are separate from the Pins of those events. Nothing syncs them".
6. **PPL-01**: add "a deceased mark" after "birth and death as fuzzy dates". Add "[NFR-10](#nfr-10) says when a Person is living".
7. **Person row** (_Data model_): add `deceased` to Key fields, after `death`. The Notes cell becomes: "Birth and death are FuzzyDates. Nothing syncs them with the birth and death Pins. A Person is living only if all three of these are true. They have no death date. They have no deceased mark. Their latest possible birth date is 110 years before today or later. A Person with no birth date passes the birth test". The Relationship row Notes cell adds: "Nothing syncs start and end with the marriage and divorce Pins".
8. **NFR-10**: replace "including hiding living Persons' details" with "It also decides what that Viewer may see under the living rule", as a sentence of its own. Add after the clause on reads: "No route or page reads Tree data another way. The living rule hides a living Person's details from a Viewer who does not own the Tree. The owner Account sees all. A Person is living only if all three of these are true. They have no death date. They have no deceased mark. Their latest possible birth date is 110 years before today or later. A Person with no birth date passes the birth test".
9. **Open question**: "- [x] Hide living people's details by default, even in a private app? Yes, from a Viewer who does not own the Tree ([NFR-10](#nfr-10), #1336)."
10. **PIN-10** (D1): "A Pin with no known place takes the Place of the Person's previous Pin. If the Person has no previous Pin, it takes the Place of the next Pin. Both cases mark the Place as inferred and replaceable. If the Person has no Pin with a Place, the record can't be a Pin: the form says so, and the user can keep the record as a note on the Person".
11. **PIN-07** (D2): "Sources are records of their own (title, repository, archive reference, URL, scan), linked to Pins and to person facts: a Person's birth, death and names, and the dates of a Relationship".
12. **Pins outside the map** (D3): add a paragraph after the first paragraph of _People and pins_: "The app saves a Pin dated before 1652-01-01, or a Pin with a Place outside the map bounds. The map can't show it, so the Person panel ([EXP-05](#exp-05)) lists it and says why."

Each requirement ID and each `<a id>` anchor stays.

## Decisions

The Spec holds D1 to D3, with answers.

**D4 · Events with no place in Intent #878** · Decides: PO

Item 10 writes the D1 answer into PIN-10: the Place of the previous or the next Pin, else a note on the Person. [Intent #878](https://github.com/henetiriki/kinscape/issues/878) holds a different value for the same case. There, an "Unmapped pin" has a date but no Place and shows in an ocean group. Its D3 asks to drop PIN-10, or to keep it and use the ocean only with no previous Pin. D3 has no answer. What does the build do about #878?

- **A.** Write PIN-10 as item 10 says. Then add a comment to #878 that quotes the new PIN-10 and asks its D3 again. A Spec of #878 changes PIN-10 later if the PO picks the ocean group.
- **B.** Write PIN-10 as item 10 says, and change nothing on #878.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Put the living rule only in NFR-10, with a link from the Person row. The acceptance checks need the rule in both places, so the plan writes it twice, word for word.
- Move the precision list from PIN-02 to the Place row. PIN-02 keeps the list, because the Place row holds field names only.

## Files that change

| File                                  | New / changed | What                        |
| ------------------------------------- | ------------- | --------------------------- |
| `docs/requirements.md`                | changed       | Items 1 to 12 of _Approach_ |
| `plans/RQ.5-people-pins-and-dates.md` | changed       | Status and deviations       |

No test changes. `scripts/__tests__/requirement-links.test.ts` reads each `(#id)` link. The new links `#nfr-10` and `#exp-05` have anchors.

## Order of work

1. Items 1 and 2 (Key concepts and PIN-04).
2. Item 3 (FuzzyDate paragraph).
3. Item 4 (PIN-02).
4. Items 5 to 9 (PPL-01, PPL-02, Person row, NFR-10, open question).
5. Items 10 to 12 (PIN-10, PIN-07, _People and pins_).
6. Run `npm run format`, then all of [Commands](../AGENTS.md#commands).
7. If D4 is A, add the comment to #878.

## Risks

- Prettier realigns a whole table when one cell grows past its column. The Pins, Person data model and NFR tables can realign. The diff stays far below the 660-line cap of `scripts/pr-checks.mts`.
- The Person row and NFR-10 both hold the living rule. A later change must edit both. The build copies one text into both.
- `lib/domain/persons/living.mts` has no 110-year test until Bug #1342 merges. Until then, the text says more than the code.
- The Pins acceptance check "ABT 1850 … between roughly 1845 and 1855" gives a wider window than the 2-year span of item 3. Intent #1336 lists it as a finding. The plan keeps the check: it tests the EXP-02 halo, a display window that M3 sets (the M2 entry of _Build milestones_). RQ.6 (#1340) tags checks with a later milestone, but its list does not name this check.

## Proof

| Acceptance check                                                                                            | Proven by                                                                |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| FuzzyDate paragraph equals `NEAR_YEARS`, `FAR_YEARS` and each qualifier's rule                              | Review: compare item 3 with `fuzzy-date.mts` lines 17 to 18 and 88 to 97 |
| PIN-04 and the Key concepts row name the same 8 qualifiers, no `YYYYMMDD`                                   | Review; `git grep YYYYMM docs/requirements.md` finds nothing             |
| Precision belongs to the Place in PIN-02                                                                    | Review of PIN-02                                                         |
| NFR-10 and the Person row give the same living rule                                                         | Review: both copy the same text                                          |
| The open question is checked off, with a link to #1336                                                      | Review of _Open questions_                                               |
| PIN-10 gives the previous-Pin rule, the next-Pin rule and the note case                                     | Review of PIN-10                                                         |
| _People and pins_ saves a Pin before 1652-01-01 or outside the map bounds, and the Person panel explains it | Review of the new paragraph                                              |
| `npm run words` and `npm test` pass                                                                         | Their output in the PR Evidence                                          |

## Out of scope

- The code of the living rule: Bug #1342.
- Which event types are ranges and which are points (EXP-01), and the Person panel text (EXP-05): Intent #58.
- The "ABT 1850" halo check: see _Risks_.
- The Fuzzy date row of `docs/glossary.md` stays: it is still true.

## Deviations
