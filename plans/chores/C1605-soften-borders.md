# Plan: C1605: Soften Polity and district borders

- **Spec:** #1605
- **Requirement IDs:** [BND-05](../../docs/requirements.md#bnd-05), [MAP-05](../../docs/requirements.md#map-05)
- **Status:** draft

## Approach

Change three values in `design/kinscape.tokens.json`:

- `map.border.colour`: `#3b3a2f` to `#6f7263`, components `[0.4353, 0.4471, 0.3882]`.
- `map.border.width`: 1.5 to 1.
- `map.district.colour`: `#6f7263` to `#8a8575`, components `[0.5412, 0.5216, 0.4588]`.

Then run `npm run tokens`. `app/tokens.css` holds no `map.border` or `map.district` token, so only `design/tokens.generated.ts` changes.

The app reads the tokens, so no app code changes:

- `features/map/layers/polities.ts`: the solid and the dashed Polity border.
- `features/map/components/Legend.tsx`: the border keys.
- `app/components/auth/SignInHero.tsx`: the hero borders and caption keys.

No app layer draws `map.district` yet. Its new value reaches only the design system copy and the boards.

The boards do not all follow the tokens. The Sign-in boards read `var(--map-border-colour)`, but they write the widths as literals. Seven map boards write `#3B3A2F` and `#6F7263` as literals. D1 and D2 decide which boards the local session edits in step 7.1.

## Decisions

**D1 · Boards that the plan lists** · Decides: Tech lead

The Chore edits only the boards that the plan lists. After the token change, these boards still draw the old border:

- `Map.dc.html`, `Map-phone-states.dc.html`: `stroke="#3B3A2F"` on Polity lines and `stroke="#6F7263"` on district lines.
- `Map-add-pin.dc.html`, `Map-phone.dc.html`, `Map-pin-count.dc.html`, `Map-pin-fan-phone.dc.html`: `stroke="#3B3A2F"` on Polity lines.
- `Map-style.dc.html`, `Map-style-phone.dc.html`: the swatch, the value text (`line-color #3B3A2F · line-width 1.5`, `line-color #6F7263`) and the sample gradients.
- `Sign-in.dc.html`, `Sign-in-proposed.dc.html`, `Sign-in-unavailable.dc.html`: caption keys of `border-top: 1.5px`.

- **A.** List these 11 boards. Replace each literal colour with `var(--map-border-colour)` or `var(--map-district-colour)`, as the Sign-in boards do. Set the value text and the key widths to the new values. Steps 2 to 7 run.
- **B.** List only the three Sign-in boards. File a Chore for the map boards. Until it merges, the map snapshots show the old borders and the app shows the new ones.
- **C.** List no board. Steps 2 to 6 run. The snapshots change only where a board reads a `var()` or mounts the Legend.
- **Other:** your own.

Recommended: A, because each map and sign-in snapshot then matches the app, and a later token change reaches the boards with no edit. B costs less now but leaves a known difference between the app and the snapshots.

**D2 · Border line widths on the boards** · Decides: Tech lead

If D1 is the recommended option: the boards draw Polity lines at widths that differ from the token. The wide Sign-in boards use 1.2, the phone Sign-in boards 1, `Map.dc.html` 1.5 and the other map boards 1.6. The done check says that the hero draws the new width and that its snapshot shows the change.

- **A.** Set each Polity line width on the listed boards to 1. The phone Sign-in boards already use 1 and need no edit.
- **B.** Change only the widths that equal the old token (`Map.dc.html` 1.5 and the caption keys). Keep 1.2 and 1.6.
- **Other:** your own.

Recommended: A, because the app draws every Polity line at `map.border.width`, and the hero snapshot then shows the new width. B edits fewer lines but keeps the hero board at 1.2.

## Files that change

| File                                                      | Origin  | New / changed | What                                                                          |
| --------------------------------------------------------- | ------- | ------------- | ----------------------------------------------------------------------------- |
| `design/kinscape.tokens.json`                             | planned | changed       | The three values, hex and components                                          |
| `design/tokens.generated.ts`                              | planned | changed       | `npm run tokens`                                                              |
| `features/map/__tests__/__snapshots__/style.test.ts.snap` | planned | changed       | `polity-borders` and `polity-borders-low`: `line-color` and `line-width`      |
| `design/canvas/project/ds/kinscape/**`                    | planned | changed       | Step 5: `tokens.css`, `tokens.json`, `components/bundle.js` and each new copy |
| `design/canvas/project/canvas.json`                       | planned | changed       | Step 4.5: `version` and `copiedAt` of the `designSystems` entry               |
| `design/canvas/VERSION`                                   | planned | changed       | Line 2, in steps 5.3 and 7.4                                                  |
| `design/canvas/project/Map.dc.html`                       | planned | changed       | D1, D2: Polity and district stroke                                            |
| `design/canvas/project/Map-phone-states.dc.html`          | planned | changed       | D1, D2: Polity and district stroke                                            |
| `design/canvas/project/Map-add-pin.dc.html`               | planned | changed       | D1, D2: Polity stroke                                                         |
| `design/canvas/project/Map-phone.dc.html`                 | planned | changed       | D1, D2: Polity stroke                                                         |
| `design/canvas/project/Map-pin-count.dc.html`             | planned | changed       | D1, D2: Polity stroke                                                         |
| `design/canvas/project/Map-pin-fan-phone.dc.html`         | planned | changed       | D1, D2: Polity stroke                                                         |
| `design/canvas/project/Map-style.dc.html`                 | planned | changed       | D1: swatch, value text, samples                                               |
| `design/canvas/project/Map-style-phone.dc.html`           | planned | changed       | D1: swatch, value text, samples                                               |
| `design/canvas/project/Sign-in.dc.html`                   | planned | changed       | D1, D2: caption keys 1px, Polity stroke 1                                     |
| `design/canvas/project/Sign-in-proposed.dc.html`          | planned | changed       | D1, D2: caption keys 1px, Polity stroke 1                                     |
| `design/canvas/project/Sign-in-unavailable.dc.html`       | planned | changed       | D1, D2: caption keys 1px, Polity stroke 1                                     |

The workflow Design: Render snapshots commits the changed `design/source/*.html`, `design/*.jpg` and `design/cards/` files.

## Order of work

These are the steps of [Changing the design system](../../design/CANVAS.md#changing-the-design-system), 2 to 7, because boards show the change.

1. CI build: edit the tokens, run `npm run tokens` and update the style snapshot with `npm test -- -u features/map/__tests__/style.test.ts`. Run step 2, `npm run design-system`. Push. Ask the tech lead in the PR for steps 3 to 5 and 7. Leave the PR a draft.
2. Tech lead, local session: step 3 `/publish-design-system`.
3. Step 4 "Updating the install".
4. Step 5 "Refreshing the canvas copy".
5. Step 7: edit the boards of D1 and D2, run `npm run design:export`, publish, read back, commit `design/canvas/` and push. Then run Design: Render snapshots once.

## Risks

- The hero draws its borders at `map.hero-border.opacity` 0.42. With the lighter colour, the hero borders can look faint. The Chore keeps that opacity. The tech lead judges the snapshot.
- District contrast is about 2.4 to 2.6:1, under 3:1. `lib/design/roles.mts` gives `map.*` borders no role, so no test fails. The tech lead accepts this in the issue.

## Proof

| Acceptance check                                                   | Proven by                                                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| The tokens file and `app/tokens.css` hold the new values           | Diff; `lib/design/__tests__/design.test.ts` fails on a stale `tokens.generated.ts`                                              |
| The sign-in hero draws its Polity borders in the new colour, width | `SignInHero.test.tsx` and `e2e/gallery-looks.spec.ts` read the token; the `sign-in-desktop` snapshot and `npm run design:check` |
| Steps 2 to 7 are done                                              | The PR comment of each step; the `design` and `gallery` jobs                                                                    |
| `canvas/project/ds/kinscape/` matches `.design-system/project/`    | The sha256 report of steps 4.6 and 5.2, in the PR                                                                               |

## Out of scope

- The board dash patterns (`5 4`, `6 4`) differ from `dash-on` 4 and `dash-off` 2.6. The Constraints keep the dashes.
- River, coastline and fan lines.

## Deviations
