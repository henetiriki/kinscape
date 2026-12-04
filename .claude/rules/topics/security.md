# Security rules

Code and workflows follow these. The automated review flags a change that breaks one.

- Only `NEXT_PUBLIC_` environment variables reach the browser. Never give a secret that prefix.
- Validate every input from outside the server (route handlers, server actions, search params, uploads) before you use it.
- On the server, check that the signed-in Account may access the Tree on every read and write. Never trust an id that the client sends.
- Do not use `dangerouslySetInnerHTML`, `eval` or `new Function` on user or third-party content.
- Give each database query parameters. Never build SQL from strings.
- Set `Cache-Control: private, no-store` on Tree data in a new page, route handler or server action.
- Never put secrets, tokens or Person data in a log or an error message.

## Workflows

A change to a workflow or action follows these:

- Pin each action and reusable workflow to a full commit SHA. Pin this repo's own too; `actions-pin-update.yml` moves those pins.
- Give a workflow the fewest `permissions:`. Use `id-token: write` only where it uses OIDC.
- Pass `${{ github.event.* }}` text through `env:`.
- Catch API calls that can fail (404, rate limit). Do not let one failure stop a loop over many items.
- Never read a prompt, settings, marketplace or rule file from the PR head.
- Read comments and reviews with an author-association filter.
- Name the app on a new required check.
- Set `restrict_untrusted_prs` to `false` only for a PR that the bot opened from a branch in this repo. `claude-run.yml` decides this with `scripts/agent-own-pr.mts`.

## New infrastructure

If a Spec needs one of these new items, list it under **Flagged concerns**:

- service
- database
- environment variable
- secret
- CODEOWNERS path

The Spec also carries a tech-lead [**Blocking** decision](../../../docs/how-we-work.md#decisions).

Add a row for a new variable, secret or service to [`infrastructure.md`](../../../docs/infrastructure.md) (Vercel, Supabase) or [`repo-settings.md`](../../../docs/repo-settings.md) (GitHub).
