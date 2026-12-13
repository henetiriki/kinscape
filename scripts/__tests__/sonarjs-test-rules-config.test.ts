import { describe, expect, it } from 'vitest';

import { lintConfig } from '@ks/scripts/__tests__/lint-config.ts';

const IMPORT = "import { expect, it } from 'vitest';\n";
const EMPTY = 'sonarjs/no-empty-test-file';
const COMPOSITE = 'sonarjs/composite-assertions';

const lint = async (code: string, path: string): Promise<string[]> =>
  (await lintConfig(code, path, [EMPTY, COMPOSITE])).map(m => m.ruleId ?? '');

const contract = (name: string): string =>
  `import { run${name}Contract } from '@ks/server/auth/__tests__/${name.toLowerCase()}-contract.ts';\n\nrun${name}Contract('memory', async () => ({}));\n`;

describe('the sonarjs test rules', () => {
  it.each(['lib/x/__tests__/x.test.ts', 'e2e/x.spec.ts'])(
    'flags a test file with no test: %s',
    async path => {
      expect(await lint("import { a } from 'b';\n", path)).toEqual([EMPTY]);
    }
  );

  it('flags a composite assertion', async () => {
    const code = `${IMPORT}it('a', () => {\n  expect(1 && 2).toBeTruthy();\n});\n`;

    expect(await lint(code, 'lib/x/__tests__/x.test.ts')).toEqual([COMPOSITE]);
  });

  it.each(['lib/x/__tests__/helper.ts', 'e2e/helper.ts'])(
    'leaves a helper file alone: %s',
    async path => {
      expect(await lint("import { a } from 'b';\n", path)).toEqual([]);
    }
  );

  it.each([
    ['server/auth/__tests__/memory-sessions.test.ts', 'Session'],
    ['server/auth/__tests__/memory-throttle.test.ts', 'Throttle'],
  ])('allows the contract suite %s', async (path, name) => {
    expect(await lint(contract(name), path)).toEqual([]);
  });
});
