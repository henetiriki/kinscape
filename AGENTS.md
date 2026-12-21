# KinScape: instructions for AI agents

A map of South Africa from 1652 to today. Historical boundaries redraw as a date slider moves. The map pins the user's ancestors where they were at the time.

## Source of truth

- `docs/requirements.md`: the baseline requirements; each has an ID (`MAP-03`). Cite IDs in plans, commits and PRs.
- `design/DESIGN.md`: the screens, and an index of the design files: how things look, the component folders and the page rule.
- [`design/topics/tokens.md`](design/topics/tokens.md): how a token value travels, from `design/kinscape.tokens.json` to the canvas.
- A screen that needs a missing component follows the [missing-components rule](.claude/rules/topics/scope.md#missing-components).
- A [workflow](design/CANVAS.md#making-the-snapshots-and-jpgs) writes `design/source/*.html`, `design/*.jpg` and `design/cards/`. Never edit these files. Edit `design/canvas/` only as [`design/CANVAS.md`](design/CANVAS.md) says. To delete a generated design file, follow [the rule](design/CANVAS.md#who-deletes-a-generated-file). If the app can't match a snapshot, or one looks wrong, don't hide the difference in code. Raise a Bug that names the screen and the difference. A change to the design system's inputs follows [Changing the design system](design/CANVAS.md#changing-the-design-system).
- [`docs/architecture.md`](docs/architecture.md): where changes go and the patterns to follow. [`docs/architecture-target.md`](docs/architecture-target.md) holds proposals, not rules.
- [`docs/how-we-work.md`](docs/how-we-work.md): the workflow, labels, roles, Intents and Specs. File an Intent for a new idea or requirement change.
- Use the terms in the [glossary](docs/glossary.md) exactly in code, UI and docs: no `User` for Account, `Marker` for Pin or `Region` for Polity.

## Rules

Claude Code loads each file of `.claude/rules/topics/` whole, and claude-code-action restores `.claude/` from the PR's base branch. A topic file wins over a role file. A role file only adds steps. A CI role name also covers its local skill, unless a row names the skill. A respond run that builds counts as a build.

- [Tests](.claude/rules/topics/tests.md)
- [Code](.claude/rules/topics/code.md)
- [Git](.claude/rules/topics/git.md)
- [Pull requests](.claude/rules/topics/pull-requests.md)
- [Plans](.claude/rules/topics/plans.md)
- [Scope](.claude/rules/topics/scope.md)
- [Data](.claude/rules/topics/data.md)
- [Security](.claude/rules/topics/security.md)
- [Writing](.claude/rules/topics/writing.md)

## Commands

Node 24 (`.nvmrc`).

- Setup: `npm ci`.
- Run: `npm run dev` and `npm run build`. Both need [`KINSCAPE_MEMORY_ADAPTERS=1`](docs/infrastructure.md#vercel) outside Vercel.
- Fix: `npm run format` fixes formatting.
- Local container: `scripts/ci-container.sh <npm script>` runs `e2e` and the `design:*` commands in the CI image ([setup and limits](docs/infrastructure.md#local-container)).
- Checks:
  - `npm run lint`
  - `npm run lint:knip`
  - `npm run lint:copies`
  - `npm run typecheck`
  - `npm run format:check`
  - `npm run words`
  - `npm test`
  - `npm run e2e`
  - `npm run validate:boundaries`

## Known mistakes

_Add an entry when you need the same correction twice._

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
