# Evidence facts

1. Read each number from its code source, not from a doc, a skill or a plan. If only a plan records a limit, write "recorded in <plan>; no code enforces it".
2. Back each "none exists" or "nothing reads it" claim with a grep of the whole repo. Grep every spelling:
   - kebab-case;
   - camelCase;
   - `class="…"`;
   - `variant="…"`;
   - `<style>` blocks;
   - `data-dc-script` strings.
3. For each change, list every reader:
   - code;
   - tests;
   - lists;
   - doc sentences;
   - usage text.

   Find readers by import and by name, not only by value.
