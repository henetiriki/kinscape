import type ts from 'typescript';

/** One style that a board writes: an element's `style` (text, or an object of `h()`), or a `<style>` block (text). `own` is its `data-own` reason. */
export type BoardStyle = {
  own?: string;
  style: Record<string, number | string> | string;
  tag: string;
};

/** What a control's design system card shows (Spec #450). */
export type Card = {
  /** The CSS width of each state's box, for a control that fills its parent. A state has no box of its own. */
  box?: string;
  /** The state boxes hold a fixed bar: each is the containing block of its `position: fixed` part. */
  contain?: boolean;
  /** The design file bullets, in any section, that the README holds, by their bold name. */
  design: string[];
  /** The CSS length of each state's control's height, for a control that fills the viewport. The preview sets it, so the component keeps its own height. */
  frame?: string;
  group: Group;
  /** The props a preview gives a no-op. `rows.onChange` names `onChange` in each item of the list prop `rows`. `sheet.onExpandedChange` names `onExpandedChange` in the object prop `sheet`. */
  handlers: string[];
  height: number;
  name: string;
  /** Space above and below each state, as a CSS length, for a message that opens outside its control. */
  pad: 0 | string;
  /** The control renders radios. The preview puts each state in its own form, so each state has its own radio group. */
  radios?: boolean;
  states: State[];
  /** The px width at which the design system shows the card. */
  width?: number;
};

/** The role of a colour token. If the role has a least contrast, `on` names the token that the contrast uses. */
export type ColourRole = {
  on?: string;
  path: string;
  role: Role;
};

/** A shared control: its name and source file. */
export type Control = { name: string; path: string };

/**
 * What the TypeScript program says of a control. `rest`: it also takes its HTML element's
 * attributes. `forms` lists the required props of each form of a control whose props are a union.
 */
export type Docs = {
  forms: string[][];
  props: Prop[];
  rest: boolean;
  summary: string;
};

/** A DTCG 2025.10 `color` value. The CSS writer reads `hex` and `alpha` (#1193 plan D4). */
export type DtcgColour = {
  alpha?: number;
  colorSpace: 'srgb';
  components: number[];
  hex?: string;
};

/** A DTCG `dimension` value. */
export type DtcgDimension = { unit: 'px' | 'rem'; value: number };

/** A DTCG `duration` value. */
export type DtcgDuration = { unit: 'ms' | 's'; value: number };

/** One layer of a DTCG `shadow` value. */
export type DtcgShadowLayer = {
  blur: DtcgDimension;
  color: DtcgColour;
  inset?: boolean;
  offsetX: DtcgDimension;
  offsetY: DtcgDimension;
  spread: DtcgDimension;
};

/** A token as the CSS writer sees it: its path, its `$type` and its resolved `$value`. */
export type DtcgToken = {
  $type?: string;
  $value: unknown;
  path: string[];
};

/** A DTCG `transition` value. */
export type DtcgTransition = {
  delay: DtcgDuration;
  duration: DtcgDuration;
  timingFunction: number[];
};

/** A group of `design/kinscape.tokens.json`: tokens and groups, and an optional note. */
export type DtcgTree = { [key: string]: unknown; $description?: string };

/** The outcome of one screen and width: `text` says why it fails, and is empty when it passes. */
export type LargeTextResult = { ok: boolean; text: string };

/** A problem that `tokenLiterals` finds in a `.module.css` file: its 1-based line and what is wrong. */
export type LiteralProblem = { line: number; text: string };

/** A custom property with a `local:` comment. */
export type LocalValue = {
  line: number;
  name: string;
  reason: string;
  value: string;
};

/** A number literal in TypeScript source. `text` is its value without a `px` suffix. */
export type NumberLiteral = { node: ts.Node; text: string };

export type Outcome = 'blocked' | 'matches';

/** A prop in a control's README table. */
export type Prop = {
  doc: string;
  name: string;
  optional: boolean;
  type: string;
};

/** One reason that lets a size stay off the scales (SC.15.6). */
export type Reason = {
  /** Whether an em length passes in any property. */
  em: boolean;
  /** `grid`: px on the 4px grid. `one`: 1px. `any`: any value. */
  form: 'any' | 'grid' | 'one';
  /** The label that starts the `$description` of a typed token. */
  label?: string;
  name: string;
  /** Where the reason holds. */
  places: ('board' | 'local' | 'token')[];
  /** True if a size in `property` passes under this reason. */
  reads: (property: string) => boolean;
};

export type Result = {
  differing: number;
  name: string;
  outcome: Outcome;
  percent: number;
};

/** The use of a colour token. Only `text` and `border` have a least contrast. */
export type Role =
  | 'border'
  | 'decorative'
  | 'disabled'
  | 'fill only'
  | 'map only'
  | 'overlay'
  | 'text';

/** How a property reads its tokens: `pick` takes the CSS name and the text of each token of the property's group from the DTCG tree. */
export type Rule = {
  kind: 'colour' | 'duration' | 'number' | 'shadow';
  pick: (tokens: DtcgTree) => { name: string; text: string }[];
};

/**
 * The settings of a step group, in `$extensions.kinscape` (#1238 plan D13). `unit` is the DTCG unit of
 * each step. A `rem` group takes px inputs and writes each step as px ÷ 16. `grid` counts steps of one `grid`; `ratio` and `hybrid` multiply by `ratio`. A `ratio` step that rounds under `min` takes `min`. `derived` takes each step of the group `from`, times `ratio`, rounded to `round`.
 */
export type ScaleSettings =
  | {
      above: number;
      base: number;
      below: number;
      blur?: number;
      min?: number;
      mode: 'ratio';
      ratio: number;
      round: number;
      unit: ScaleUnit;
    }
  | {
      above: number;
      grid: number;
      limit: number;
      mode: 'hybrid';
      ratio: number;
      unit: ScaleUnit;
    }
  | {
      from: string;
      mode: 'derived';
      ratio: number;
      round: number;
      unit: ScaleUnit;
    }
  | { grid: number; mode: 'grid'; steps: number; unit?: ScaleUnit };

/** A DTCG unit that a scale step has. */
export type ScaleUnit = DtcgDimension['unit'] | DtcgDuration['unit'];

/** One part of a design check that CI splits: shard `number` of `total`, counted from 1. */
export type Shard = { number: number; total: number };

export type Shot = {
  fullPage: boolean;
  height: number;
  scale: number;
  width: number;
};

/**
 * A size that the size check reads. `token`: it passes as a token, as a media condition that equals a
 * breakpoint does. `names`: the `var()` names of the tokens of its group that it equals. `local`: its
 * line is a local value with a listed reason.
 */
export type Size = {
  file: string;
  line: number;
  local: boolean;
  names: string[];
  property: string;
  token: boolean;
  value: string;
};

/** A control inside a state: its name on `window.KinScape`, its props and its text. */
export type Slot = {
  children?: string;
  control: string;
  /** The props of this control that a preview gives a no-op, named as `Card.handlers` names them. */
  handlers?: string[];
  props: Record<string, unknown>;
};

/** One state a preview mounts. A slot holds a control; a preview draws it from `window.KinScape`. */
export type State = {
  children?: Slot[] | string;
  /** The form that the state shows: its name, set as `data-form` on the state's box, and the CSS width of that box. */
  form?: { box: string; name: string };
  /** The props of this state alone that a preview gives a no-op, named as `Card.handlers` names them. */
  handlers?: string[];
  /** Matches the case of the same label in `react-18-cases.tsx`. */
  label: string;
  props: Record<string, unknown>;
  /** A control for each prop that takes an element, by prop name. */
  slots?: Record<string, Slot>;
};

/** One part of a sum token (`$extensions.kinscape.sum`): a reference to a token, `times` times (1 if not given). */
export type SumPart = { times?: number; token: string };

/** A font file `app/layout.tsx` loads: its path under `app/` and the face it declares. */
export type SystemFile = {
  path: string;
  style: string;
  weight: string;
};

/** One entry of `type.fonts` in the design system's `tokens.json`. */
export type SystemFont = {
  family: string;
  file: string;
  style: string;
  weight: string;
};

export type SystemGroup = {
  family: string;
  name: string;
  styles: SystemStyle[];
};

export type SystemToken = {
  name: string;
  usage: string;
  value: string;
};

/** The design system's `tokens.json`. */
export type SystemTokens = {
  border: { tokens: SystemToken[] };
  breakpoint: { tokens: SystemToken[] };
  color: { themes: { id: string; name: string }[]; tokens: SystemToken[] };
  focus: { tokens: SystemToken[] };
  layout: { tokens: SystemToken[] };
  motion: { tokens: SystemToken[] };
  name: string;
  radius: { tokens: SystemToken[] };
  shadow: { tokens: SystemToken[] };
  size: { tokens: SystemToken[] };
  spacing: { tokens: SystemToken[] };
  type: {
    families: Record<string, string>;
    fonts: SystemFont[];
    groups: SystemGroup[];
  };
  version: number;
  z: { tokens: SystemToken[] };
};

/**
 * A shape of a Polity: the days are `YYYY-MM-DD`, `to` is the first day after it, `lines` are its line ids with no leading "-".
 * `spansOf` in `scripts/map-shapes.mts` makes it.
 */
export type TintSpan = {
  /** Two contested shapes with the same days and lines are two claims on one land. */
  contested: boolean;
  from: string;
  lines: string[];
  polity: string;
  /** `null` for a shape with no last day. */
  to: null | string;
};

/** A tree of strings, numbers and groups. */
export type Tree = { [key: string]: number | string | Tree };

type Group =
  | 'Actions'
  | 'Feedback'
  | 'Forms'
  | 'Foundation'
  | 'Layout'
  | 'Map'
  | 'Overlays';

type SystemStyle = {
  fontSize: string;
  fontStyle: string;
  fontWeight: string;
  letterSpacing: string;
  lineHeight: string;
  name: string;
  usage: string;
};
