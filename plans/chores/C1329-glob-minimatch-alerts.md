# Plan: C1329: Lift the glob override to 14.0.7 and remove the minimatch overrides

- **Spec:** #1329
- **Status:** approved

## Approach

Three Dependabot alerts are open: #5 and #7 (`glob` ≤ 14.0.5) and #8 (`minimatch` 11.0.6 to 11.0.9). `npm audit` offers only `--force`, which returns `style-dictionary` to 5.3.2.

- **`glob`:** the `glob` override pins 14.0.3. Change the pin to 14.0.7, the last 14.x release. 14.0.6 is the first fixed release. The override reaches `fontnik` (`^7.1.6`) and `@bundled-es-modules/glob` (`^13.0.6`, under `style-dictionary`). On Node, `@bundled-es-modules/glob` loads `glob/raw`, and 14.0.7 keeps that export. `glob` 14.0.7 asks for `minimatch` `^11.0.5`.
- **`minimatch` overrides:** `eslint` and `@eslint/config-array` already ask for `^11.0.5`. `@typescript-eslint/typescript-estree` 8.72.2 asks for `^10.2.2`, and 8.74.0 asks for `^11.0.1`. Each `typescript-eslint` package pins the other packages of its family, so move the whole family to 8.74.0 in one `npm update`. `eslint-config-next` accepts `^8.56.0`. 8.74.0 accepts `typescript` `<6.1.0` and `eslint` 10. After the update, remove the three nested `minimatch` overrides. No copy from 7 up to 11.0.1 (GHSA-g3hv-75wg-m249) returns.
- **`minimatch` 11.0.10:** `npm audit fix` without `--force` moves 11.0.8 to 11.0.10. Each parent range accepts it.
- **Docs:** update the Overrides table. Add the missing `react-dom-18` row. The table then lists each override in `package.json`.

The other overrides stay. `mapshaper` 0.8.18 still asks for `better-sqlite3` `^12.10.0`. `mproj` 0.1.6 still pins `geographiclib` 1.48.0. Each `eslint-plugin-*` peer range still stops at `eslint` 9. `react-dom-18` asks for `react` `^18.3.1`.

Use `--cache "$TMPDIR/npm-cache"` on each `npm` command that writes the cache: the `~/.npm` cache has root-owned files.

## Alternatives considered

- **`glob` 15.0.0:** a new major release. 14.0.7 fixes both alerts with no API change, and it keeps the exact pin of the existing override.
- **A range (`^14.0.6`) for `glob`:** the existing overrides use exact pins. Dependabot does not update an override, so a range gives no automatic update.
- **Keep the `minimatch` overrides and change them to `^11.0.10`:** this keeps three overrides that no package needs after the update.

## Files that change

| File                   | New / changed | What                                                                                                   |
| ---------------------- | ------------- | ------------------------------------------------------------------------------------------------------ |
| `package.json`         | changed       | `glob` override to `14.0.7`. Remove the three nested `minimatch` overrides                             |
| `package-lock.json`    | changed       | `glob` 14.0.7, `minimatch` 11.0.10, `typescript-eslint` and each `@typescript-eslint/*` package 8.74.0 |
| `docs/dependencies.md` | changed       | Overrides table: `glob` row, remove the `minimatch` row, add a `react-dom-18` row                      |

## Order of work

1. In `package.json` › `overrides`, set `glob` to `14.0.7`.
2. Run `npm update typescript-eslint` with each `@typescript-eslint/*` name in the tree. Check that `npm ls typescript-eslint @typescript-eslint/typescript-estree --all` shows only 8.74.0.
3. Remove the nested `minimatch` overrides under `eslint`, `@eslint/config-array` and `@typescript-eslint/typescript-estree`. If an entry then holds no override, remove it.
4. Run `npm install`. Then run `npm audit fix`.
5. Check `npm audit`, `npm ls glob minimatch --all` and the `package-lock.json` diff. The diff holds only the packages in _Files that change_.
6. Edit the `docs/dependencies.md` › Overrides table:
   - `glob`: "Clears" adds GHSA-qxr8-q827-836c and GHSA-c6wh-w8c3-cv3g. "Remove when" becomes "`fontnik` and `@bundled-es-modules/glob` accept `glob` ≥ 14.0.6".
   - Remove the `minimatch` row.
   - Add `react-dom-18` | `react` 18 peer conflict | The gallery and the boards no longer load React 18.
7. Run `npm run tokens`. Check that `git status` shows no change to its output.
8. Run all [Commands](../../AGENTS.md#commands) checks.

## Risks

- **A lint rule changes between `typescript-eslint` 8.72.2 and 8.74.0.** A new report then fails `npm run lint`. If lint fails, write a "Big:" line. Do not change a rule.
- **`npm update` moves a package outside this plan.** Step 5 checks the lockfile diff. Revert any other entry.
- **`docs/dependencies.md` is at 269 of 275 words.** The `minimatch` row removes about 20 words, and the new text adds about 15. Run `npm run words` after step 6.

## Proof

| Acceptance check                                    | Proven by                                                       |
| --------------------------------------------------- | --------------------------------------------------------------- |
| `npm audit` reports 0 vulnerabilities               | `npm audit` output in the PR                                    |
| `glob` 14.0.7, no `minimatch` from 11.0.6 to 11.0.9 | `npm ls glob minimatch --all` output in the PR                  |
| No `minimatch` override in `package.json`           | The diff                                                        |
| `npm run tokens` output is the same as on `main`    | `git status` after `npm run tokens`; `style-dictionary.test.ts` |
| All Commands checks pass                            | Output in the PR                                                |
| Dependabot closes alerts #5, #7 and #8              | The tech lead, after the merge                                  |

## Deviations

- The `react-dom-18` "Remove when" names the gallery and the boards, not only the design export of #1329: `lib/design/cards.mts` › `VENDOR` also loads React 18.
