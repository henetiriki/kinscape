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

`design/kinscape.tokens.json` holds the values (DTCG 2025.10).

A value can refer to another with `{group.name}`.

## The CSS

`npm run tokens` runs Style Dictionary (`lib/design/style-dictionary.mts`). It writes `app/tokens.css` and `design/tokens.generated.ts`. `design.test.ts` fails if one is stale or the source breaks DTCG.

## Scales

The `scale` group holds the step groups `text`, `line`, `space`, `radius`, `duration` and `length`.
The settings of a group are in `$extensions.kinscape`: `mode`, `unit` and these inputs:

- **grid:** `grid`, `steps`.
- **ratio:** `base`, `ratio`, `below`, `above`, `round`, optional `min`.
- **hybrid:** `grid`, `limit`, `ratio`, `above`.
- **explicit:** `values`.
- **derived:** `from` (a step group), `ratio`, `round`.

Widths and heights over 92px take `length` steps.

A role takes a breakpoint step in `$extensions.kinscape.breakpoints.<name>`. `npm run tokens` writes a marked `@media` block.

## Names

A component uses a purpose name. A purpose name refers to a `scale` step: `space.inset.m` refers to `{scale.space.400}`.

A sum token holds `$extensions.kinscape.sum`, a list of `{ token, times }`. `npm run tokens` writes its `calc()` and its px `$value` at a 16px root.

The property sets the spacing role:

- `inset`: padding, position offsets and negative margins.
- `gap`: gap properties and inline margins.
- `stack`: block margins.

The suffix names the step: `2xs` (4px) to `5xl` (64px).

If no name fits, make the size a [local value](#the-size-check). Only a `layout` token can hold a size of one use. A spacing token is a token of `size`, `layout`, `focus` or `motion` whose last key ends in a spacing word (`lib/design/spacing.mts`). It refers to a token or holds a sum, or it is a 1px nudge. A typed px `size` or `layout` token follows [Exceptions](#exceptions).

## Units

Text, line heights and spacing use rem. So does a `size` token that refers to a rem step. Other kinds use px. The checks compare px: `16px` equals `1rem`.

`e2e/large-text.spec.ts` opens each screen at 200% text. `lib/design/large-text.json` lists the failures. A new failure fails. So does a passing entry.

## Breakpoints

`breakpoint.$extensions.kinscape.queries` names each media query from width and height tokens.

- **Use a query.** Put `/* breakpoint: phone */` before the `{`. `npm run tokens` writes the condition.
- **Change a width.** Edit the token. Then run `npm run tokens`.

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

- `literals.test.ts` fails on a `.module.css` literal that equals a token of its group, or a bad local value.
- `sizes.test.ts` fails on an off-token size.

## The size check

`lib/design/sizes.mts` reads each size of every property in each `.module.css` file and in `app/globals.css`. It also reads each `style` literal and each JSX size prop and timer delay of a `.tsx` file outside tests. `font` counts as weight, size and `/line`. A size is a length, a duration, a z-index, an opacity, a font weight or a `stroke-width`.

A size passes in these cases:

- It is one of these:
  - `0`, a percentage, an `fr` or a keyword;
  - `100vw`, `100vh` or `100dvh`;
  - a `1px`, `1rem` or `1em` beside a `*`;
  - a unitless factor or divisor;
  - the last argument of `round()`.
- It equals a token of its property's group: `border` for a border width, `map` for an opacity, `motion` for a transform length.
- Its line is a local value with a listed reason.
- It is on `lib/design/off-token-sizes.json`.

A JSX size prop is `size`, `iconSize`, `width`, `height` or `widths`, on a component or an outer `<svg>`. It fails on a number, or on a `const` of numbers that its name refers to.

A local value is a custom property with `/* local: <reason> */`. `npm run sizes` prints each local value. The states.mts gallery values frame a preview.

## Exceptions

A reason passes its own properties and form. A reader outside them fails, also through a custom property. `left` and `top` hold only a point.

| Reason    | Passes                                                                                                     | Typed token  |
| --------- | ---------------------------------------------------------------------------------------------------------- | ------------ |
| `shape`   | width, height, `min-*`, `max-*`, radius, border width, grid tracks: px on the 4px grid; em in any property | "A shape:"   |
| `nudge`   | 1px in any property                                                                                        | "A nudge:"   |
| `drawing` | as `shape`, any value; `stroke-width`, `letter-spacing`, font size, `--point-x`, `--point-y`               | "A drawing:" |
| `frame`   | width, height, `min-height` of a board frame, px on the grid. Never in app code.                           | none         |
| `floor`   | a token only                                                                                               | "A floor:"   |

An entry holds a file, a property, a value and a `count`. After a change, run `npm run sizes`.

## Boards

`npm run design:export` fails a board size that is not `var(--token)`. A `data-own="<reason>"` element passes the sizes of [its reason](#exceptions).

## Change a value

1. Edit the value in `design/kinscape.tokens.json`. Edit its `$description`. For a step, edit the group's settings ([Scales](#scales)).
2. Run `npm run tokens`.
3. Run the tests.

Then follow [Changing the design system](../CANVAS.md#changing-the-design-system) for the rest.
