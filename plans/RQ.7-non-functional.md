# Plan: RQ.7: Non-functional

- **Spec:** #1341
- **Requirement IDs:** [NFR-01](../docs/requirements.md#nfr-01), [NFR-04](../docs/requirements.md#nfr-04), [NFR-06](../docs/requirements.md#nfr-06), NFR-11 (new), [MAP-04](../docs/requirements.md#map-04), [EXP-07](../docs/requirements.md#exp-07)
- **Status:** approved

## Approach

The change is text only. It edits four files and two issues, and adds no code and no test.

1. **`docs/requirements.md`:**
   - NFR-01 gives 250 ms on the tech lead's laptop (D1), the `map-date-redraw` measure, the check once per milestone, and the comment on the milestone's Intent (D4). It also gives the 2500 ms CI guard of `e2e/date-dock.spec.ts` and `e2e/pins.spec.ts`.
   - The (M4) MAP check at line 76 says "no redraw longer than the target in NFR-01".
   - NFR-04 keeps only the one-click export of all data as JSON and GeoJSON (D2).
   - A new row NFR-11, priority Must, holds the daily automatic backup. It says that M6 decides how the backup fits the budget. The row has the anchor `<a id="nfr-11"></a>`.
   - EXP-07 adds: each trail also shows its generation number, so colour is not the only signal ([NFR-06](../docs/requirements.md#nfr-06)).
   - The M3 entry keeps `[NFR-04](#nfr-04)`, because NFR-04 now names only the export. The M6 entry ends with "Last: the daily backup ([NFR-11](#nfr-11))."
2. **Design files (D3):** `design/DESIGN.md:111` and the Account menu row of `design/topics/feedback.md:20` put "Export all data" in M3 and the last backup time in M6. No board changes.
3. **`scripts/setup-github.sh` (D6):** line 75 drops "backups". Line 78 adds "daily backup".
4. **Intents (D5):** the build edits #58 and #60 with the text of the Spec, Behaviour item 7.

Both design files are in `DESIGN_FILES` (`lib/design/system.mts`), so `claude-hand-back.yml` labels the PR `hand-back`. The CI build edits the two design files (step 1). `npm run design-system` writes only the ignored `.design-system/`, so the tech lead runs steps 2 to 6 in a local session ([design-system rule](../.claude/rules/topics/scope.md#design-system)). The CI build leaves the PR a draft.

## Alternatives considered

- Leave the M3 entry as it is, or add "(export)" after NFR-04. The NFR-04 row already names only the export, so the link alone is correct.
- Put the 2500 ms guard in a test comment only. The Spec asks NFR-01 to name it, so a reader of NFR-01 knows that CI does not check 250 ms.

## Files that change

| File                                                         | New / changed | What                                                                                                   |
| ------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------ |
| `docs/requirements.md`                                       | changed       | NFR-01, NFR-04 and new NFR-11 rows; EXP-07 row; the (M4) MAP check; the M6 entry of _Build milestones_ |
| `design/DESIGN.md`                                           | changed       | Line 111: "Export all data" in M3, the last backup time in M6                                          |
| `design/topics/feedback.md`                                  | changed       | Account menu row: "(Export: M3, backup time: M6)"                                                      |
| `scripts/setup-github.sh`                                    | changed       | M3 line drops "backups"; M6 line adds "daily backup"                                                   |
| `design/canvas/project/ds/`                                  | changed       | Steps 4 and 5 of Changing the design system copy the new `README.md`                                   |
| `design/canvas/project/canvas.json`, `design/canvas/VERSION` | changed       | Steps 4.5 and 5.3 set the version                                                                      |
| `plans/RQ.7-non-functional.md`                               | changed       | Status and Deviations                                                                                  |

## Order of work

1. CI build: edit `docs/requirements.md`. Run `npx prettier --write docs/requirements.md` and `npm test -- scripts/__tests__/requirement-links.test.ts`.
2. CI build: edit `scripts/setup-github.sh`. Run `bash -n scripts/setup-github.sh`.
3. CI build: edit `design/DESIGN.md` and `design/topics/feedback.md` (step 1 of [Changing the design system](../design/CANVAS.md#changing-the-design-system)).
4. CI build: edit #58 and #60 with `gh issue edit`, as the Spec, Behaviour item 7 says. Paste `gh issue view` of each in Evidence.
5. CI build: run all of [Commands](../AGENTS.md#commands). Ask the tech lead in the PR to run steps 2 to 6. Leave the PR a draft.
6. Tech lead, local session: run steps 2 to 6 of Changing the design system. No board shows the change, so step 7 does not run.
   - Step 2: `npm run design-system`.
   - Step 3: `/publish-design-system`.
   - Step 4: "Updating the install" (4.1 to 4.6).
   - Step 5: "Refreshing the canvas copy" (5.1 to 5.5).
   - Step 6: push the branch. If the `design` or `gallery` job fails on a snapshot or a card image, run Design: Render snapshots.
7. Tech lead: compare each file under `design/canvas/project/ds/kinscape/` with `.design-system/project/` by sha256. Paste the result in Evidence.

## Risks

- `scripts/setup-github.sh` sets a description only when it makes a milestone. The live M3 milestone on GitHub keeps "backups" (D6 accepts this).
- `scripts/setup-github.sh:73` still says "three easy epochs" for M1. RQ.6 changed the M1 entry of `docs/requirements.md`. The Spec does not cover line 73, so this plan leaves it.
- Until M6, the one-click export is the only copy outside Supabase. The Supabase Free plan has no automatic backups.
- `design/canvas/project/ds/kinscape/README.md:151` holds the old Account menu row until step 5. No test compares it with `.design-system/`, so only the step 4.6 and 5.2 reports catch a missed copy.

## Proof

| Acceptance check                                                           | Proven by                                                                                                               |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| NFR-01 gives 250 ms, the laptop, the measure, the comment and 2500 ms      | Review of the NFR-01 row                                                                                                |
| NFR-04 holds only the export in M3; NFR-11 the backup, last in M6          | Review of both rows and the M6 entry; `scripts/__tests__/requirement-links.test.ts` checks the `nfr-11` anchor and link |
| EXP-07 names a second signal                                               | Review of the EXP-07 row                                                                                                |
| The design files put the export in M3 and the backup time in M6            | Review of `design/DESIGN.md:111` and `design/topics/feedback.md:20`                                                     |
| `scripts/setup-github.sh` names no backup in M3 and the daily backup in M6 | Review of lines 75 and 78; `bash -n` in Evidence                                                                        |
| #58 names no backup; #60 lists NFR-11 and the backup check                 | `gh issue view 58` and `gh issue view 60` in Evidence                                                                   |
| Steps 2 to 6 finish                                                        | The tech lead's session output in Evidence                                                                              |
| `canvas/project/ds/kinscape/` matches `.design-system/project/`            | The step 4.6 and 5.2 sha256 report in Evidence                                                                          |
| No board in `design/canvas/` changes                                       | `git diff --name-only origin/main -- design/canvas/` lists only `project/ds/`, `canvas.json` and `VERSION`              |
| `npm run words` and `npm test` pass                                        | Their output in Evidence                                                                                                |

## Out of scope

- The "Last backup" line on the boards `Map.dc.html` and `Map-phone-states.dc.html`, and in the `ACCOUNT` sample of `lib/design/states.mts`: a proposed M6 state.
- The export itself (#58) and the daily backup and its store (#60).
- The M1 line of `scripts/setup-github.sh`.

## Deviations
