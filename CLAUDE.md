@AGENTS.md
@docs/security.md
@docs/writing.md

## Claude-specific notes

- The project default model is `opusplan`: Opus in plan mode, Sonnet otherwise. For `/refine`, see [How we work](docs/how-we-work.md#drafting-with-claude).
- Keep shared instructions in `AGENTS.md` and `.claude/rules/topics/`. Only put things here that apply to Claude alone.
