# Plan: RD.1: Requirements for public reference data

- **Spec:** #1575
- **Requirement IDs:** [NFR-02](../docs/requirements.md#nfr-02), [NFR-03](../docs/requirements.md#nfr-03), [NFR-10](../docs/requirements.md#nfr-10)
- **Status:** approved

## Approach

Edit `docs/requirements.md` only. Copy each text of Behaviour 1 to 4 of #1575 word for word:

- NFR-02: replace the Requirement cell with the text of Behaviour 1. The link to NFR-01 is `[NFR-01](#nfr-01)`.
- NFR-03: replace the Requirement cell with the text of Behaviour 2.
- NFR-10: replace only the first sentence with the text of Behaviour 3. The link to NFR-03 is `[NFR-03](#nfr-03)`.
- _Map and live date control_: add the (M4) check of Behaviour 4 as the last item of **Acceptance checks**. The link to NFR-02 is `[NFR-02](#nfr-02)`. A blank line separates it from the item before it, as it does for each other item.

Each priority cell stays: Should, Must, Must. No code, test or screen changes.

## Alternatives considered

- A unit test that reads the requirement texts: rejected. The texts are docs, and a test of their words breaks on each later wording change. Review of the diff proves them.

## Files that change

| File                   | Origin  | New / changed | What                                                           |
| ---------------------- | ------- | ------------- | -------------------------------------------------------------- |
| `docs/requirements.md` | planned | changed       | NFR-02, NFR-03 and NFR-10 texts; one new (M4) check for NFR-02 |

## Order of work

1. Edit the NFR-02, NFR-03 and NFR-10 rows.
2. Add the (M4) check to the end of the _Map and live date control_ checks.
3. Run `npm run format`, then the checks of the [CI build row](../.claude/rules/topics/tests.md#checks-per-run).
4. Run `git diff --word-diff docs/requirements.md`. Check that only the four texts changed.

## Risks

- NFR-10 is the widest row of the NFR table, so Prettier pads each row again. The line diff then shows each row of the table. Step 4 of the order of work proves that only the four texts changed.

## Proof

| Acceptance check                                     | Proven by                                       |
| ---------------------------------------------------- | ----------------------------------------------- |
| NFR-02 has the text of Behaviour 1 and Should        | Review of the diff                              |
| NFR-03 has the text of Behaviour 2 and Must          | Review of the diff                              |
| NFR-10 first sentence is Behaviour 3; the rest stays | Review of the diff                              |
| The (M4) check is last and links to NFR-02           | Review of the diff; the link anchor is `nfr-02` |
| Each other requirement and check keeps its text      | `git diff --word-diff` (order of work, step 4)  |
| `npm run words` and `npm run format:check` pass      | CI and the build's check run                    |

## Out of scope

- The public boundary file, its credits and the licence check: RD.2 (#1576).
- A measure of the first load in code. NFR-02 names a manual check by the tech lead.
- Map tiles (PMTiles): M4 (#292).

## Deviations

- Big: NFR-03 says "Each data file carries each credit that its licence asks for", because "The file" named no file. Behaviour 2 of #1575 has the same text.
