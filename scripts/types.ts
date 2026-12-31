import type { BoardStyle } from '@ks/lib/design/types.ts';
import type { BoundaryVersion, Kind } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types.ts';

/** A route file under `app/` and the URL path it serves. */
export type AppRoute = { file: string; path: string };

/** What `approve` in `approve-plan.mts` returns: bad answers, decisions still open, and the plan's new text. */
export type Approval = { errors: string[]; open: string[]; text: string };

/** One uploaded file in the design system index's `assetGroups.<Group>.files`. */
export type AssetRecord = {
  blob: string;
  name: string;
  size: number;
  type: string;
};

/** `design/canvas/export.json`: how `npm run design:export` turns boards into snapshots. */
export type CanvasExport = {
  /** The canvas's path for the app icon; snapshots use `app/icon0.svg`. */
  icon: string;
  /** Boards with no plain snapshot of their own, and the snapshot a link to one opens. */
  links: Record<string, string>;
  snapshots: CanvasSnapshot[];
};

export type CanvasSnapshot = {
  /** The part of the viewport to keep, in px. The snapshot then shows only that part, at its size. */
  clip?: { height: number; width: number; x: number; y: number };
  /** The board in `design/canvas/project/`. */
  file: string;
  name: string;
  props?: Record<string, unknown>;
  state?: Record<string, unknown>;
  viewport: { height: number; width: number };
};

/** A file of the design system build that the canvas copy holds differently, or holds alone, or lacks. */
export type CanvasStale = {
  kind: 'differs' | 'extra' | 'missing';
  path: string;
};

/** A file of a pull request, as `pulls/<n>/files` returns it. */
export type Changed = {
  additions: number;
  deletions: number;
  filename: string;
  previous_filename?: string;
  status: string;
};

/** A sentence of a topic file that another rule file holds too (rule-copies.mts). */
export type Copy = { file: string; sentence: string; topic: string };

export type Denial = {
  // An estimate at API prices of the cost of the turn that made the call; unknown if the
  // transcript doesn't link the denial to a turn.
  costUsd?: number;
  detail: string;
  tool: string;
};

export type DesignExportDeps = {
  /**
   * Loads the prepared board in Chromium, fills its template and returns the page's HTML with
   * the styles that the board writes. `tokens` holds each token colour as `r,g,b`.
   */
  render: (
    html: string,
    snapshot: CanvasSnapshot,
    tokens: string[]
  ) => Promise<{ html: string; styles: BoardStyle[] }>;
};

/** The parts of `design-system.json` that `design-system-publish.mts` writes; other keys pass through. */
export type DesignIndex = {
  [key: string]: unknown;
  assetGroups: Record<
    string,
    {
      files: Record<string, AssetRecord>;
      name: string;
      order: string[];
      tile: string;
    }
  >;
  lastChange: { at: string; by: string; note: string; via: string };
};

export type DesignShotsCiDeps = {
  append: (file: string, text: string) => void;
  /** Runs git with the given arguments and returns its output. */
  git: (args: string[]) => string;
};

/** The environment variables that a script reads. */
export type Env = Record<string, string | undefined>;

export type Gh = (args: string[], input?: string) => string;

/** What `gh-fetch.mts` needs to call the GitHub API: `fetch`, the token and `<owner>/<repo>`. */
export type GhFetchDeps = {
  fetch: typeof fetch;
  repo: string;
  token: string;
};

/** A rule of `headers()` in `next.config.ts`, as the no-store check reads it. */
export type HeaderRule = {
  has?: unknown[];
  headers: { key: string; value: string }[];
  missing?: unknown[];
  source: string;
};

export type MapShapesConfig = {
  /** The first day after the last shape. A Polity that exists today has none. */
  endDay?: string;
  /** What `endDay` stands for. A config that has none gets `null` on its last shape: a version of the Polity may start on `endDay` in another file. */
  endKind?: Kind;
  /** `area` for an approximate area of an African polity, `district` for a district; none for a Polity of the colonies. */
  level?: MapShapesLevel;
  polity: string;
  shapes: MapShapesShape[];
};

/** The mapshaper call of `map-shapes.mts`; a test passes a fake. */
export type MapShapesDeps = Pick<PrepareMapDataDeps, 'applyCommands'>;

/** The one level that a config names; a Polity of the colonies has none. */
export type MapShapesLevel = Extract<
  BoundaryVersion['level'],
  'area' | 'district'
>;

export type MapShapesPoint = [number, number];

export type MapShapesShape = {
  /** The ids of the other rows of `data/sources.json` that the note cites. None is the `source`. */
  cites?: string[];
  confidence: BoundaryVersion['confidence'];
  /** True if another Polity claims the same land on the same days. The tint check then skips the pair. */
  contested?: boolean;
  /** What `to` stands for. Only a shape with `to` has it. */
  endKind?: Kind;
  from: string;
  /** The lines of each inner ring, for land that the shape surrounds and does not hold. A shape with `parts` has no holes. */
  holes?: string[][];
  /** The ids of the lines of the ring, in order. A leading "-" reverses a line. */
  lines: string[];
  /** The volume and page, who placed the line, and what the source leaves open. `map-shapes.mts` does not read it. */
  note: string;
  /** The lines of each further ring, for a shape with parts that do not touch. */
  parts?: string[][];
  /** How exact the source is about `from`. */
  precision: Precision;
  source: string;
  /** What `from` stands for. */
  startKind: Kind;
  /** The day the shape ends, when a gap lies before the next shape; else the next shape's first day. */
  to?: string;
};

/** A rule file of `docs/patterns/` and the globs of its `paths:` frontmatter. */
export type PatternFile = { globs: string[]; path: string };

/** The `gh`, `git` and file calls of `plan-new.mts`; a test passes fakes. */
export type PlanNewDeps = {
  files: {
    list: (dir: string) => string[];
    read: (path: string) => string;
    write: (path: string, text: string) => void;
  };
  gh: Gh;
  git: (args: string[]) => string;
};

/** The summary and `gh` calls of `pr-checks.mts`; a test passes fakes. */
export type PrChecksDeps = {
  append: (file: string, text: string) => void;
  gh: Gh;
};

export type PrepareMapDataDeps = {
  applyCommands: (
    commands: string,
    input: Record<string, string | Uint8Array>
  ) => Promise<Record<string, string | Uint8Array>>;
  download: (url: string) => Promise<Uint8Array>;
  glyphRange: (
    font: Uint8Array,
    start: number,
    end: number
  ) => Promise<Uint8Array>;
};

/** The `gh` call of `render-ready.mts`; a test passes a fake. */
export type RenderReadyDeps = { gh: Gh };

/** A check run or a commit status in `statusCheckRollup` of `gh pr list`. */
export type RollupItem =
  | {
      __typename: 'CheckRun';
      conclusion: string;
      name: string;
      status: string;
    }
  | { __typename: 'StatusContext'; context: string; state: string };

/** The helpers that `defineRootHelpers` in `design-export.mts` puts on `window` for `inlineStyles`. */
export type RootHelpers = {
  keepRootNames: (names: RootName[]) => void;
  rootNamesOf: (sheet: CSSStyleSheet) => RootName[];
};

/** A custom property of a `:root` rule, as its name and value. */
export type RootName = readonly [name: string, value: string];

/** A settings file in `.github/agent/`: its permission rules, and the command of its Bash hook. */
export type Settings = { allow: string[]; deny: string[]; hook?: string };

/** A module a source names, and whether only types come from it. */
export type Specifier = { specifier: string; typeOnly: boolean };

/** The helpers that `defineStyleHelpers` in `design-export.mts` puts on `window` for the two inline steps. */
export type StyleHelpers = {
  probed: (
    element: HTMLElement,
    declared: CSSStyleDeclaration[],
    read: (computed: CSSStyleDeclaration) => string
  ) => string;
  selectors: (list: string) => StyleSelector[];
  styleRules: (rules: CSSRuleList) => CSSStyleRule[];
  written: (
    tokens: string[],
    computed: CSSStyleDeclaration,
    name: string
  ) => string | undefined;
};

/** One selector of a rule: what an element matches, and its pseudo-element if it has one. */
export type StyleSelector = { base: string; pseudo?: string };

/** The attributes of `<filter id="texture">` on the Map board. */
export type TextureFilter = {
  azimuth: string;
  baseFrequency: string;
  diffuseConstant: string;
  elevation: string;
  lightingColour: string;
  numOctaves: string;
  seed: string;
  surfaceScale: string;
};

export type Transcript = {
  // Each Bash call in order. `durationMs` is the time to its result. It is missing for a call with no
  // timed result, such as the call that ran at a stop.
  commands: { command: string; durationMs?: number }[];
  costUsd: number | undefined;
  denials: Denial[];
  durationMs: number | undefined;
  finalText: string;
  model: string | undefined;
  // The result event's subtype ("success", "error_max_turns", ...), or "no result" if the run
  // stopped before one.
  outcome: string;
  // Bash calls that began with a `cd` into the run directory and weren't denied: the hook in
  // .github/agent/settings.json cut that `cd`.
  stripped: number;
  // Tool calls by name; a Bash call is counted by the command it starts with (`Bash:npm`).
  tools: Record<string, number>;
  turns: number | undefined;
};

/** The `gh pr list` fields that `update-branch.mts` reads. */
export type UpdateBranchPr = {
  autoMergeRequest: { enabledAt: string } | null;
  headRefOid: string;
  isCrossRepository: boolean;
  isDraft: boolean;
  mergeable: string;
  number: number;
  reviewDecision: string;
  statusCheckRollup: RollupItem[];
};

/** The helper that `defineValueHelpers` in `design-export.mts` puts on `window` for `pageHtml`. */
export type ValueHelpers = {
  substitute: (text: string, element?: Element) => string;
};
