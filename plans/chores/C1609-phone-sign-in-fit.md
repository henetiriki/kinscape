# Plan: C1609: Fit the phone sign-in form to the bottom, so more of the map shows

- **Spec:** #1609
- **Requirement IDs:** [NFR-05](../../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

On a phone, the form pane gets the height of its form, and the hero takes the rest of the page.

`app/components/layout/SignInLayout.module.css`:

- `.layout`: `min-height: 100vh`, then `min-height: 100dvh` in an `@supports` block, because the build drops a repeated property. On desktop, the two are equal, so the desktop layout does not change.
- Phone `.hero`: `flex: 1 0 auto` and `min-height: var(--layout-sign-in-hero-phone)`. The `height` and `min-height: 0` lines go.
- Phone `.pane`: `flex: none` replaces `flex: 1`.

The column then works as the issue says:

- At 392 × 844, the hero takes the space that the form leaves.
- After a wrong password, the alert makes the pane taller and the hero shorter. The pane ends at the bottom edge, so the Sign in button stays in the same place.
- At 844 × 390, the hero stays at its 180px minimum, and the page scrolls.

`SignInHero` takes its height from `min-height: 100%`. The phone hero has no fixed height now, so this resolves to `auto`, and the drawing collapses to 0px. D1 decides the fix. With the recommended option, the phone block of `app/components/auth/SignInHero.module.css` sets `.hero` to `position: absolute; inset: 0`. The layout's `.hero` is `position: relative`, so the drawing fills it. The phone wordmark comes after the hero in the markup, so it stays on top. D2 sets the crop and the pin. The drawing keeps its paths.

The M2 phone boards (`Sign-in-phone-default.dc.html`, `Sign-in-phone.dc.html`, `Sign-in-phone-unavailable.dc.html`) mount `KinScape.SignInLayout` with an absolute SVG. They take the new layout from the bundle. D2 changes their drawing. The two proposed boards draw their own frame. Step 7.1 gives them the same layout:

- The hero `div`: `flex: 1 0 auto; min-height: var(--layout-sign-in-hero-phone)` replaces `height: var(--layout-sign-in-hero-phone); flex: none`.
- The `form`: `flex: none` replaces `flex: 1`.

The tokens file and `design/topics/layout.md` are hand-back rows. The CI build builds the CSS and test rows. A local session builds the hand-back rows and runs the design system steps.

## Decisions

**D1 · How the phone drawing fills the taller hero** · Decides: Tech lead

The layout's phone `.hero` grows by flex. Its height is not definite, so `SignInHero`'s `min-height: 100%` gives 0px.

- **A.** In the phone block of `SignInHero.module.css`, set `.hero` to `position: absolute; inset: 0`. Only the hero's own file changes. The M2 boards fill their hero the same way.
- **B.** Make the layout's phone `.hero` a flex column, and give `SignInHero`'s `.hero` `flex: 1`. Both files change. `SignInLayout` then sets how its `hero` child sizes.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · How much of the country the phone drawing shows** · Decides: Tech lead

On a tall phone, the centred crop cuts the west coast, so the reader cannot easily know the country.

- **A.** Show both coasts: `xMidYMin meet` on the viewBox `126 0 1044 890`. The land takes two thirds of a tall hero, and the sea takes the rest. The pin grows to 32 units.
- **B.** Keep the centred crop.
- **Other:** your own.

**Answer: A** (@henetiriki)

On a phone on its side, the hero is 180px tall, so the whole country shows small in the middle of the sea. @henetiriki keeps this.

## Files that change

| File                                                           | Origin     | New / changed | What                                                                            |
| -------------------------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------------- |
| `app/components/layout/SignInLayout.module.css`                | planned    | changed       | `100vh` and `@supports` `100dvh`; the phone hero grows; the pane does not       |
| `app/components/layout/__tests__/SignInLayout.test.tsx`        | planned    | changed       | The phone test reads `min-height`, `flex: 1 0 auto` and the pane's `flex: none` |
| `app/components/auth/SignInHero.module.css`                    | planned    | changed       | D1: the phone `.hero` fills its slot                                            |
| `app/components/auth/__tests__/SignInHero.test.tsx`            | planned    | changed       | New tests: `.hero` fills its slot; D2: the crop and the pin                     |
| `e2e/sign-in.spec.ts`                                          | planned    | changed       | New tests: 392 × 844, a wrong password, 844 × 390 and D2 at 427 × 952           |
| `e2e/box.ts`                                                   | additional | new           | One home for the bounding box helper of three specs                             |
| `e2e/map-desktop.spec.ts`                                      | additional | changed       | Imports `box`                                                                   |
| `e2e/map-phone.spec.ts`                                        | additional | changed       | Imports `box`                                                                   |
| `app/components/auth/SignInHero.tsx`                           | additional | changed       | D2: the crop and the pin of the phone drawing                                   |
| `design/canvas/project/Sign-in-phone.dc.html`                  | additional | changed       | D2: the crop and the pin                                                        |
| `design/canvas/project/Sign-in-phone-default.dc.html`          | additional | changed       | D2: the crop and the pin                                                        |
| `design/canvas/project/Sign-in-phone-unavailable.dc.html`      | additional | changed       | D2: the crop and the pin                                                        |
| `design/kinscape.tokens.json`                                  | planned    | changed       | Hand-back. The `layout.sign-in.hero-phone` description only                     |
| `design/topics/layout.md`                                      | planned    | changed       | Hand-back. The `SignInLayout` line: the phone hero grows from 180px             |
| `design/canvas/project/ds/kinscape/**`                         | planned    | changed       | Step 5: `tokens.json`, `README.md`, `components/bundle.css` and each new copy   |
| `design/canvas/project/canvas.json`                            | planned    | changed       | Step 4.5: `version` and `copiedAt` of the `designSystems` entry                 |
| `design/canvas/VERSION`                                        | planned    | changed       | Line 2, in steps 5.3 and 7.4                                                    |
| `design/canvas/project/Sign-in-phone-default-proposed.dc.html` | planned    | changed       | Step 7.1: the hero grows from its minimum, and the form does not grow           |
| `design/canvas/project/Sign-in-phone-proposed.dc.html`         | planned    | changed       | Step 7.1: the hero grows from its minimum, and the form does not grow           |

The workflow Design: Render snapshots commits the changed `design/source/*.html`, `design/*.jpg` and `design/cards/` files.

The new `design/kinscape.tokens.json` description is "Smallest height of the sign-in hero on a phone." `lib/design/__tests__/design.test.ts` reads the value only, and the value stays 180px.

## Order of work

These are the steps of [Changing the design system](../../design/CANVAS.md#changing-the-design-system), 2 to 7, because boards show the change.

1. CI build: the unit tests first. See them fail on the old CSS. Then the two CSS files and the e2e tests. Push. Ask the tech lead in the PR for the hand-back rows and steps 2 to 5 and 7. Leave the PR a draft.
2. Tech lead, local session: the tokens description and the `layout.md` line. Run step 2, `npm run design-system`.
3. Step 3 `/publish-design-system`.
4. Step 4 "Updating the install".
5. Step 5 "Refreshing the canvas copy". In step 5.4, the export changes only the three M2 phone snapshots.
6. Step 7: edit the two proposed boards, run `npm run design:export`, publish, read back, commit `design/canvas/` and push. Then run Design: Render snapshots once.

## Risks

- Until step 7 and the workflow run, the `sign-in-phone` and `sign-in-phone-error` snapshots show the 180px hero. `npm run design:check` fails on them in the CI build. The PR stays a draft until the workflow renders them.
- The issue gives 420px, 310px and 80px. The tests prove them in a browser. If one differs by a pixel, the build writes a "Big:" line, and the tech lead decides.
- At 200% text on a tall phone, the form can push the hero to 180px. The page then scrolls, as the Constraints allow.

## Proof

| Acceptance check                                                                                   | Proven by                                                                                   |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 392 × 844: hero 420px, no scroll, the note is the last line, the button ends 80px above the bottom | `e2e/sign-in.spec.ts`                                                                       |
| Wrong password at 392 × 844: hero 310px, the button stays in the same place                        | `e2e/sign-in.spec.ts`: the button box before and after the alert                            |
| 844 × 390: hero 180px, the page scrolls to the button                                              | `e2e/sign-in.spec.ts`                                                                       |
| The phone drawing is as tall as the hero, in each case                                             | `e2e/sign-in.spec.ts`: the `svg[data-art="phone"]` box against the `[data-slot="hero"]` box |
| `design:check` passes for `sign-in-desktop`, `sign-in-phone`, `sign-in-phone-error`                | The `design` job, after the workflow run                                                    |
| The five phone sign-in snapshots show the new layout                                               | The workflow commit; the tech lead reads the five JPGs                                      |
| Steps 2 to 7 are done                                                                              | The PR comment of each step; the `design` and `gallery` jobs                                |
| `canvas/project/ds/kinscape/` matches `.design-system/project/`                                    | The sha256 report of steps 4.6 and 5.2, in the PR                                           |
| Step 5.4 changes only the five phone sign-in snapshots                                             | The step 5.4 output, in the PR                                                              |
| D2: at 427 × 952, the land takes two thirds of the hero                                            | `e2e/sign-in.spec.ts`                                                                       |

## Out of scope

- `SignInForm.module.css` keeps `margin-top: auto` on the phone note. With a pane that does not grow, it has no effect.
- The desktop layout and the desktop boards.

## Deviations

- Big: the export also changes the `sign-in-desktop` and `sign-in-unavailable` snapshots, which the acceptance check on step 5.4 does not allow. They get new CSS class names and lose a redundant hero `height`. Their JPGs do not change (5ae02018).
- Big: D2 replaces the issue's constraint that the drawing keeps its centred crop. It adds `SignInHero.tsx` and the three M2 boards, and changes the drawing of the two proposed boards too (f6cacd3c, 15d3974d).
- An old browser keeps `min-height: 100vh`, and an `@supports` block sets `100dvh`. It runs the design system steps again.
- `box` moves to `e2e/box.ts`, so two map specs that the plan did not name now import it.
