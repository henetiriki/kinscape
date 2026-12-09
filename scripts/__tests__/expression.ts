// Runs a workflow's own expressions, so the tests check what the workflow does. GitHub's syntax is a
// subset of JavaScript's for these expressions. GitHub compares strings without
// regard to case and JavaScript does not: the cases use one spelling of each value. A missing property
// gives undefined, as in GitHub, because each `.` becomes `?.`. The code under test is this repo's own
// workflow file, never input from outside, so `new Function` is safe here.
export const BOT = 'kinscape-bot[bot]';

const contains = (haystack: string | string[] | undefined, item: string) =>
  Array.isArray(haystack)
    ? haystack.includes(item)
    : String(haystack ?? '').includes(item);

// GitHub's startsWith ignores case.
const startsWith = (text: string | undefined, prefix: string) =>
  String(text ?? '')
    .toLowerCase()
    .startsWith(prefix.toLowerCase());

const format = (template: string, ...args: string[]) =>
  template.replace(/\{(\d+)\}/g, (_, i: string) => args[Number(i)] ?? '');

export const evaluate = (
  source: string,
  github: object,
  inputs: object = {}
) => {
  const expression = source
    .replace(/^\s*\$\{\{|\}\}\s*$/g, '')
    .replace(/([A-Za-z_\]])\.(?=[A-Za-z_])/g, '$1?.');

  // eslint-disable-next-line sonarjs/code-eval -- the test runs the expression text of a workflow file
  return new Function(
    'github',
    'inputs',
    'vars',
    'fromJSON',
    'contains',
    'format',
    'startsWith',
    `return (${expression});`
  )(
    github,
    inputs,
    { KINSCAPE_BOT_LOGIN: BOT },
    JSON.parse,
    contains,
    format,
    startsWith
  ) as unknown;
};
