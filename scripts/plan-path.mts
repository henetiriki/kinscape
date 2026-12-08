// The path of a plan file. This file imports nothing, so a script in a `scripts`-only sparse checkout
// can import it.
export const PLAN =
  /^plans\/(?:(?:bugs|chores)\/)?(?!BUILD|README|TEMPLATE)[\w.-]+\.md$/;
