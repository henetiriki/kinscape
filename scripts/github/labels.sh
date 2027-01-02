# Sourced by setup-github.sh and check-github.sh: the repo's labels, one place.

# Print one line per label: name|colour|description. Lines starting with # are notes.
labels() {
  grep -v '^#' <<'EOF'
# Applied by Dependabot to its pull requests
dependencies|0366D6|Dependency update
# Status: whose turn is it
status: draft|E5E7EB|Still being written
status: ready-for-po|F59E0B|Waiting on the product owner
status: ready-for-dev|10B981|Approved, a person picks it up
status: ready-for-agent|0EA5E9|Claude plans it in GitHub Actions
status: blocked|7F1D1D|Waiting on someone outside the team, or a failed agent run
# claude-hand-back.yml adds it to a pull request that changes a hand-back path or names a board, a canvas file outside ds/ or a deleted generated file in its plan. The build agent adds it to a partial build.
hand-back|B60205|A local session builds a part of this PR
# The build agent adds it to a draft PR that changes design/canvas/; design-agent-shots.yml marks the PR ready after a good render and removes it
ready-after-render|C5DEF5|The render marks this PR ready after a good run
# A local session adds it at its first publish to the canvas; the merge releases it. See "Locking the canvas" in design/CANVAS.md
canvas-lock|D93F0B|This PR published to the canvas. No other PR publishes until it merges
# Added by the tech lead to a pull request to start claude-fix-review.yml; the run removes it
fix-review|FBCA04|Claude fixes the review's findings on this PR
# Added by the tech lead to a pull request to start claude-resolve-conflict.yml; the run removes it
resolve-conflict|0E8A16|Claude merges main into this PR and resolves the conflicts
# The tech lead adds it to a pull request over the line cap of pr-checks.mts
size: accepted|5319E7|The tech lead accepts a PR over the line cap
# The tech lead adds it to a pull request that edits a test which the approved plan does not list
tests: accepted|1D76DB|The tech lead accepts an edited test that the approved plan does not list
EOF
}

# GitHub's default labels that overlap with ours, and our retired ones: setup-github.sh deletes them.
RETIRED_LABELS=(bug documentation duplicate enhancement "good first issue" "help wanted" invalid question wontfix
  "status: in-progress" "status: in-review" accessibility
  "type: intent" "type: spec" "type: bug" "type: chore")
