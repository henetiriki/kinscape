# Evidence

## Facts

Do these in a refine round and in a refresh.

1. Read each number from its code source, not from a doc, a skill or a plan. If only a plan records a limit, write "recorded in <plan>; no code enforces it".
2. Back each "none exists" or "nothing reads it" claim with a grep of the whole repo. Grep every spelling: kebab-case, camelCase, `class="…"`, `variant="…"`, `<style>` blocks and `data-dc-script` strings.
3. For each change, list every reader: code, tests, lists, doc sentences and usage text. Find readers by import and by name, not only by value.

## Refine round

Do these in a refine round only.

4. Back each "the check misses X" or "no test fails" claim with a dry run on a copy of `main`. Do the run in the scratchpad. Take each count from the run. If the run needs Chromium, write `Not checked: needs Chromium`.
5. Read the plans of the issue's blockers. Carry each limit that they record into the body.
6. After each answer, trace what the new text affects. Do this before the next question.
7. If the issue has an Intent, read its lines and its answered decisions before the draft. If an option weakens a line, name the line in the option. Do not recommend that option.
8. List each value that the body leaves open. Ask about each one. Judge a gap with the test in `.github/agent/refresh.md` › Plan run step 3.
