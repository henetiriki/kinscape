---
paths:
  - 'design/kinscape.tokens.json'
  - 'app/tokens.css'
  - 'design/tokens.generated.ts'
  - 'scripts/tokens.mts'
  - 'lib/design/**'
---

# Tokens

## The source

`design/kinscape.tokens.json` holds the values (DTCG 2025.10) in these groups:

- `scale`
- `colour`
- `shadow`
- `font`
- `type`
- `space`
- `radius`
- `size`
- `border`
- `focus`
- `motion`
- `layout`
- `breakpoint`
- `z`
- `map`

A value can refer to another with `{group.name}`. A `$description` holds the usage note.

## The CSS

`npm run tokens` runs Style Dictionary (`lib/design/style-dictionary.mts`). It writes `app/tokens.css` and `design/tokens.generated.ts`. Edit neither. It also rewrites each marked `@media` ([Breakpoints](#breakpoints)). `design.test.ts` fails if one is stale or the source breaks DTCG.

`design/tokens.generated.ts` has an export for each group except `scale`, plus `*Px` and `motionMs` numbers.

## Scales

The `scale` group holds the step groups `text`, `line`, `space`, `radius` and `duration`.
The settings of a group are in `$extensions.kinscape`: `mode`, `unit` and these inputs:

- **grid:** `grid`, `steps`.
- **ratio:** `base`, `ratio`, `below`, `above`, `round`, optional `min`.
- **hybrid:** `grid`, `limit`, `ratio`, `above`.
- **explicit:** `values`.
- **derived:** `from` (a step group), `ratio`, `round`.

A step name is a 100-based number. Grid, hybrid and explicit mode start at 100. In ratio mode, the base is 400. A name below 100 fails. A hybrid ratio part starts at the last grid step.

A role takes a breakpoint step in `$extensions.kinscape.breakpoints.<name>`. `npm run tokens` writes a marked `@media` block.

Step n is base × ratioⁿ, rounded to the nearest multiple of the rounding unit, and at least `min`. A halfway value rounds to the larger multiple.

## Names

A component uses a purpose name. A purpose name refers to a `scale` step: `space.inset.m` refers to `{scale.space.400}`.

The property sets the spacing role:

- `inset`: padding, position offsets and negative margins.
- `gap`: gap properties and inline margins.
- `stack`: block margins.

The suffix names the step: `2xs` (4px) to `5xl` (64px).

If no name fits, make the size a [local value](#the-size-check). Only a `layout` token can hold a size of one use.

## Units

Text, line heights and spacing use rem. So do the `size` tokens `icon-*`, `wordmark-*` and `hatch-period-s`. Other kinds use px. A rem group keeps px inputs. The checks compare px: `16px` equals `1rem`.

`e2e/large-text.spec.ts` opens each screen at 200% text. `lib/design/large-text.json` lists the failures. A new failure fails. So does a passing entry.

## Breakpoints

`breakpoint.$extensions.kinscape.queries` names each media query from width and height tokens.

- **Use a query.** Put `/* breakpoint: phone */` before the `{`. `npm run tokens` writes the condition.
- **Change a width.** Edit the token. Then run `npm run tokens`.
- **Add a query.** Add it to `queries`.

`breakpoints.test.ts` fails on an unmarked width or height `@media`, an unknown marker or a stale condition. It also fails a width or height in a media query string of a `.ts` or `.tsx` file outside tests.

## Direct readers

Each module outside tests that imports `design/tokens.generated.ts` or reads `design/kinscape.tokens.json`. `tokens-page.test.ts` names a missing reader of either file.

- **MapLibre paint and the drawings that copy the map.** MapLibre takes values, not `var()`.
  - `features/map/style.ts`
  - `features/map/layers/pins.ts`
  - `features/map/layers/polities.ts`
  - `features/map/components/Legend.tsx`
  - `lib/ui/hatch.ts`
  - `app/components/auth/SignInHero.tsx`
  - `app/components/layout/SignInLayout.tsx`
  - `app/screens/map-frame.tsx`
  - `app/screens/map-account-menu/page.tsx`
  - `app/screens/map-pin-count/MapPinCountScreen.tsx`
- **JavaScript that needs a number.**
  - `app/components/foundation/usePhone.ts`
  - `app/components/layout/MapLayout.tsx`
  - `app/components/feedback/Toast.tsx`
  - `features/map/components/DateDock.tsx`
- **Scripts that build files.**
  - `scripts/tokens.mts` writes the file ([The CSS](#the-css)).
  - `scripts/design-export.mts`
  - `scripts/design-system.mts`
  - `scripts/sizes.mts`
  - `lib/design/states.mts`
- `scripts/workflows-diagram.mts`
- **Tool settings that skip the generated file.**
  - `eslint.config.mjs`
  - `knip.ts`

## The checks

- `literals.test.ts` fails on a `.module.css` literal that equals a token of its group, a bad local value or an `own:` comment.
- `sizes.test.ts` fails on an off-token size ([The size check](#the-size-check)).

## The size check

`lib/design/sizes.mts` reads each size of every property in each `.module.css` file and in `app/globals.css`. It also reads each `style` literal and each JSX size prop and timer delay of a `.tsx` file outside tests. `font` counts as weight, size and `/line`. A size is a length, a duration, a z-index, an opacity, a font weight or a `stroke-width`. It is also a length in `@media` or in a custom property.
A size passes in these cases:

- It is `0`, a percentage, an `fr`, a keyword, `100vw`, `100vh`, `100dvh` or a `* 1px` multiplier.
- It equals a token of its property's group: `border` for a border width, `map` for an opacity, `motion` for a transform length.
- Its line is a local value with a listed reason.
- It is on `lib/design/off-token-sizes.json`.

Any other size fails the test.

A JSX size prop is `size`, `iconSize`, `width`, `height` or `widths`, on a component or an outer `<svg>`. It fails on a number, or on a `const` of numbers that its name refers to. A caller names a step: `size='m'`. A drawing size is a CSS `drawing` local value.

A local value is a custom property with `/* local: <reason> */`. The reason is `shape`, `nudge` (1px), `drawing` or `frame` (the viewport of a board). Any other reason fails, and so does `own:`. `npm run sizes` prints each local value.

An entry holds a file, a property, a value and a `count`. The test fails if a count differs from the code. After a change, run `npm run sizes`.

## Boards

`npm run design:export` fails a board size that is not `var(--token)`. A size has the meaning of [The size check](#the-size-check). A `data-own="<reason>"` element passes its own sizes.

## Change a value

1. Edit the value in `design/kinscape.tokens.json`. Edit its `$description`. For a step, edit the group's settings ([Scales](#scales)).
2. Run `npm run tokens`.
3. Run the tests.

Then follow [Changing the design system](../CANVAS.md#changing-the-design-system) for the rest.
