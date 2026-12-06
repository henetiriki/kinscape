#!/usr/bin/env bash
# Apply KinScape's GitHub configuration: labels, issue Types, milestones, repo settings,
# the ruleset protecting main, and security/Actions settings.
# Needs the GitHub CLI (brew install gh) and `gh auth login` as a repo admin. The issue Types need
# the `user` scope on a personal account: gh auth refresh -h github.com -s user.
# Safe to re-run. To change a setting, change it here in a PR, merge, then re-run.
# Verify with: ./scripts/check-github.sh
set -euo pipefail
REPO="${1:-$(gh repo view --json nameWithOwner --jq .nameWithOwner)}"
# The GitHub App's bot the CI agent runs as, set below as repo variables. The one place its values
# are written. The App's client id and private key are set by hand: docs/repo-settings.md.
BOT_LOGIN='kinscape-agent[bot]'
BOT_ID=352551460
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "== Labels"
# The list, and the retired names, are in scripts/github/labels.sh (ignore a retired one already gone).
source "$DIR/github/labels.sh"
while IFS='|' read -r name color description; do
  gh label create "$name" --repo "$REPO" --color "$color" --description "$description" --force
done < <(labels)
for l in "${RETIRED_LABELS[@]}"; do
  gh label delete "$l" --repo "$REPO" --yes 2>/dev/null || true
done

echo "== Issue Types"
# The list is in scripts/github/issue-types.sh. The loop updates a Type that differs and creates a
# missing Type. Then it deletes each other Type. The script matches a Type on its name, so Bug keeps its id.
source "$DIR/github/issue-types.sh"
live=$(live_issue_types "$REPO")
owner_id=$(gh api "users/${REPO%/*}" --jq .node_id)
while IFS='|' read -r name color description; do
  row=$(grep -F "|$name|" <<<"$live" | head -n1 || true)
  if [ -z "$row" ]; then
    gh api graphql -f owner="$owner_id" -f name="$name" -f color="$color" -f description="$description" -f query='
      mutation($owner: ID!, $name: String!, $color: IssueTypeColor!, $description: String!) {
        createIssueType(input: {ownerId: $owner, name: $name, color: $color, description: $description, isEnabled: true}) { clientMutationId }
      }' >/dev/null
    echo "issue type: $name"
  elif [ "${row#*|}" != "$name|$color|$description|true" ]; then
    gh api graphql -f id="${row%%|*}" -f color="$color" -f description="$description" -f query='
      mutation($id: ID!, $color: IssueTypeColor!, $description: String!) {
        updateIssueType(input: {issueTypeId: $id, color: $color, description: $description, isEnabled: true}) { clientMutationId }
      }' >/dev/null
    echo "issue type updated: $name"
  fi
done < <(issue_types)
while IFS='|' read -r id name _; do
  [ -z "$id" ] && continue
  issue_types | grep -q "^$name|" && continue
  gh api graphql -f id="$id" -f query='
    mutation($id: ID!) { deleteIssueType(input: {issueTypeId: $id}) { clientMutationId } }' >/dev/null
  echo "issue type deleted: $name"
done <<<"$live"

echo "== Milestones"
existing=$(gh api "repos/$REPO/milestones?state=all" --jq '.[] | "\(.number)|\(.title)"')
while IFS='|' read -r title desc; do
  # Match a live milestone on its M<n> prefix, so a changed title renames it.
  number="" current=""
  while IFS='|' read -r n t; do
    [ "${t%% *}" = "${title%% *}" ] && { number=$n; current=$t; break; }
  done <<<"$existing"
  if [ -z "$number" ]; then
    gh api "repos/$REPO/milestones" -f title="$title" -f description="$desc" >/dev/null
    echo "milestone: $title"
  elif [ "$current" != "$title" ]; then
    gh api -X PATCH "repos/$REPO/milestones/$number" -f title="$title" >/dev/null
    echo "milestone renamed: $current -> $title"
  fi
done <<'EOF'
M0 Foundations|Repo, CLAUDE.md, stack scaffold, CI, blank map deployed
M1 Time-aware map|Boundary model and date control with three easy epochs
M2 People and pins|People, relationships, pins, persistence and sign-in
M3 Jurisdiction and exploring|Jurisdiction lookup, filters, search
M4 Pre-Union boundaries|Polity layer 1652-1910 and first district layers
M5 Apartheid-era homelands and richer views|Homeland layers, epochs, playback, trails, sources
M6 Hardening|Remaining Should/Could items, accessibility, offline, daily backup
EOF

echo "== Autolinks"
# One per requirement ID prefix, so a bare MAP-03 in an issue, PR or commit links to its row.
source "$DIR/github/requirement-prefixes.sh"
expected=$(expected_autolinks "$REPO") || { echo "No requirement ID prefixes in docs/requirements.md; autolinks left alone." >&2; exit 1; }
existing=$(gh api "repos/$REPO/autolinks" --jq '.[] | "\(.id) \(.key_prefix) \(.url_template) \(.is_alphanumeric)"')
# Delete any autolink that is not expected (unknown prefix or another URL).
while read -r id spec; do
  [ -z "$id" ] && continue
  grep -qxF -- "$spec" <<<"$expected" && continue
  gh api -X DELETE "repos/$REPO/autolinks/$id" >/dev/null
  echo "autolink removed: ${spec%% *}"
done <<<"$existing"
# Create the missing ones.
kept=$(cut -d' ' -f2- <<<"$existing")
while read -r prefix url alphanumeric; do
  grep -qxF -- "$prefix $url $alphanumeric" <<<"$kept" && continue
  gh api -X POST "repos/$REPO/autolinks" -f key_prefix="$prefix" -f url_template="$url" -F is_alphanumeric="$alphanumeric" >/dev/null
  echo "autolink added: $prefix"
done <<<"$expected"

echo "== Variables"
gh variable set KINSCAPE_BOT_LOGIN --repo "$REPO" --body "$BOT_LOGIN"
gh variable set KINSCAPE_BOT_ID --repo "$REPO" --body "$BOT_ID"
# The logins whose comments the agents read (.github/actions/run-claude/action.yml).
source "$DIR/github/team-logins.sh"
team=$(team_logins "$REPO") || { echo "Could not read the write collaborators; KINSCAPE_TEAM_LOGINS left alone." >&2; exit 1; }
gh variable set KINSCAPE_TEAM_LOGINS --repo "$REPO" --body "$team"

echo "== Repository settings"
gh api -X PATCH "repos/$REPO" \
  -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
  -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=COMMIT_MESSAGES \
  -F delete_branch_on_merge=true -F allow_update_branch=true -F allow_auto_merge=true \
  -F has_issues=true -F has_wiki=false -F has_projects=false -F has_discussions=false >/dev/null
# Only collaborators open issues and PRs. REST has no issue field, so use GraphQL.
gh api graphql -f id="$(gh api "repos/$REPO" --jq .node_id)" -f query='
  mutation($id: ID!) {
    updateRepository(input: {repositoryId: $id, issueCreationPolicy: COLLABORATORS_ONLY, pullRequestCreationPolicy: COLLABORATORS_ONLY}) {
      clientMutationId
    }
  }' >/dev/null
# Only collaborators can comment, which the policy above doesn't cover. GitHub drops the limit
# after six months (its maximum); re-running this restarts the six months. The expiry goes in a
# variable, which backlog-interaction-limit.yml reads: the Actions token can't read the limit.
expires=$(gh api -X PUT "repos/$REPO/interaction-limits" -f limit=collaborators_only -f expiry=six_months --jq '.expires_at[:10]')
gh variable set KINSCAPE_INTERACTION_LIMIT_EXPIRES --repo "$REPO" --body "$expires"

# Create or update the ruleset named $1 from the JSON file $2.
ruleset() {
  echo "== Ruleset: $1"
  local id
  id=$(gh api "repos/$REPO/rulesets" --jq "[.[] | select(.name==\"$1\") | .id] | first // empty")
  if [ -n "$id" ]; then
    gh api -X PUT "repos/$REPO/rulesets/$id" --input "$DIR/github/$2" >/dev/null
  else
    gh api -X POST "repos/$REPO/rulesets" --input "$DIR/github/$2" >/dev/null
  fi
}
ruleset "Protect main" ruleset-main.json
ruleset "Protect po-preview" ruleset-po-preview.json
ruleset "Protect tags" ruleset-tags.json

echo "== Security and Actions"
gh api -X PUT "repos/$REPO/vulnerability-alerts" >/dev/null
gh api -X PUT "repos/$REPO/automated-security-fixes" >/dev/null
gh api -X PUT "repos/$REPO/actions/permissions/workflow" \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false >/dev/null
# Secret scanning, private vulnerability reporting and code scanning are free on a public repo.
gh api -X PATCH "repos/$REPO" \
  -f 'security_and_analysis[secret_scanning][status]=enabled' \
  -f 'security_and_analysis[secret_scanning_push_protection][status]=enabled' >/dev/null
gh api -X PUT "repos/$REPO/private-vulnerability-reporting" >/dev/null
gh api -X PATCH "repos/$REPO/code-scanning/default-setup" -f state=configured -f query_suite=default >/dev/null
# Allowed actions: GitHub's own, this repo's, the two third-party actions the workflows use, and
# oven-sh/setup-bun, which claude-code-action calls. Actions an allowed action calls need listing too.
gh api -X PUT "repos/$REPO/actions/permissions" \
  -F enabled=true -F sha_pinning_required=true -f allowed_actions=selected >/dev/null
gh api -X PUT "repos/$REPO/actions/permissions/selected-actions" \
  -F github_owned_allowed=true -F verified_allowed=false \
  -f "patterns_allowed[]=$REPO/*" \
  -f 'patterns_allowed[]=anthropics/claude-code-action@*' \
  -f 'patterns_allowed[]=codecov/codecov-action@*' \
  -f 'patterns_allowed[]=oven-sh/setup-bun@*' >/dev/null
gh api -X PUT "repos/$REPO/actions/permissions/fork-pr-contributor-approval" \
  -f approval_policy=all_external_contributors >/dev/null

echo "Done. Verify with: ./scripts/check-github.sh"
