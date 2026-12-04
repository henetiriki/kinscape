# Evidence

## Facts

Do items 1 to 3 of [`shared-evidence.md`](../../../.github/agent/shared-evidence.md).

## Refine round

Do these in a refine round only.

4. Back each "the check misses X" or "no test fails" claim with a dry run on a copy of `main`. Do the run in the scratchpad. Take each count from the run. If the run needs Chromium, write `Not checked: needs Chromium`.
5. Read the plans of the issue's blockers. Carry each limit that they record into the body.
6. After each answer, trace what the new text affects. Do this before the next question.
7. If the issue has an Intent, read its lines and its answered decisions before the draft. If an option weakens a line, name the line in the option. Do not recommend that option.
8. List each value that the body leaves open. Ask about each one. Judge a gap with the test in `.github/agent/refresh.md` › Plan run step 3.
