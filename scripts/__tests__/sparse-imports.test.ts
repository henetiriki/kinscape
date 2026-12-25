import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import type { Step } from '@ks/scripts/__tests__/types';

// A job or action that fetches `main` with a sparse checkout, or copies paths of it with
// `git archive`, holds only the paths it lists, and it installs no packages. So each script it
// runs may import only files under those paths and Node's own modules.

// A `git archive` copy (`archive`) holds only its paths, a root file too. A sparse checkout holds
// each root file.
type Group = { archive: boolean; scripts: string[]; sparse: string[] };
type Reader = (file: string) => string | undefined;
type Visit = { found: string[]; next: { by: string; file: string }[] };

const WORKFLOWS = '.github/workflows';
const ACTIONS = '.github/actions';
// A `node` command, with its flags before the file.
const COMMAND = /\bnode\s+(?:-\S*\s+)*(\S+\.mts)\b/g;
// `git archive <ref> <paths> | tar -x -C <folder>`: the copy holds the paths, in the folder.
const ARCHIVE = /\bgit archive \S+ ([^|\n]+)\| ?tar -x -C (\S+)/g;
// A `from` import and a side-effect import. Node erases `import type` and `export type` before it
// runs the file, so they load nothing. A clause has no `=`, so the text of a template string that
// holds an import stays out of the match.
const IMPORT =
  /^(?:import|export)\s(?!type\b)[^;=]*?\bfrom\s+'([^']+)'|^import\s+'([^']+)'/gm;

/** The `node <file>.mts` commands under a folder, as paths from that folder. */
const scriptsUnder = (commands: string[], folder: string): string[] => [
  ...new Set(
    commands
      .filter(command => command.startsWith(`${folder}scripts/`))
      .map(command => command.slice(folder.length))
  ),
];

/** The scripts that each sparse checkout or `git archive` copy of the steps serves: the `node <file>.mts` commands under its folder. */
const groupsOf = (steps: Step[]): Group[] => {
  const commands = steps.flatMap(step =>
    [...(step.run ?? '').matchAll(COMMAND)].map(match => match[1])
  );
  const checkouts = steps
    .filter(step => step.uses?.startsWith('actions/checkout@'))
    .flatMap(step => {
      const list = step.with?.['sparse-checkout'];

      if (typeof list !== 'string') {
        return [];
      }

      const folder =
        typeof step.with?.path === 'string' ? `${step.with.path}/` : '';

      return [
        {
          archive: false,
          scripts: scriptsUnder(commands, folder),
          sparse: list
            .split('\n')
            .map(line => line.trim())
            .filter(line => line !== ''),
        },
      ];
    });
  const archives = steps.flatMap(step =>
    [...(step.run ?? '').matchAll(ARCHIVE)].map(match => ({
      archive: true,
      scripts: scriptsUnder(commands, `${match[2]}/`),
      sparse: match[1].trim().split(' '),
    }))
  );

  return [...checkouts, ...archives];
};

const specifiersOf = (text: string): string[] =>
  [...text.matchAll(IMPORT)].map(match => match[1] ?? match[2]);

const held = (file: string, { archive, sparse }: Group): boolean =>
  (!archive && !file.includes('/')) ||
  sparse.some(path => file === path || file.startsWith(`${path}/`));

const targetOf = (from: string, specifier: string): string | undefined => {
  if (specifier.startsWith('#ks/')) {
    return specifier.slice(4);
  }

  return specifier.startsWith('.')
    ? posix.join(posix.dirname(from), specifier)
    : undefined;
};

/** What one file shows: its own problem, or the files that it imports. */
const visit = (file: string, by: string, group: Group, read: Reader): Visit => {
  if (!held(file, group)) {
    return {
      found: [`${file} is outside the sparse checkout (${by})`],
      next: [],
    };
  }

  const text = read(file);

  if (text === undefined) {
    return { found: [`${file} does not exist (${by})`], next: [] };
  }

  const specifiers = specifiersOf(text).filter(
    specifier => !specifier.startsWith('node:')
  );

  // Node resolves `#ks/` through the nearest package.json. A copy without one resolves it through
  // the workspace's, and then runs the files of the pull request.
  const needsPackage =
    specifiers.some(specifier => specifier.startsWith('#ks/')) &&
    !held('package.json', group);

  return {
    found: [
      ...(needsPackage
        ? [`${file} imports #ks/ and the copy has no package.json (${by})`]
        : []),
      ...specifiers
        .filter(specifier => targetOf(file, specifier) === undefined)
        .map(specifier => `${file} imports the package ${specifier} (${by})`),
    ],
    next: specifiers.flatMap(specifier => {
      const target = targetOf(file, specifier);

      return target === undefined
        ? []
        : [{ by: `imported by ${file}`, file: target }];
    }),
  };
};

/** Each file that a script of the group reaches and the checkout lacks, and each package it needs. */
const problems = (group: Group, read: Reader): string[] => {
  const seen = new Set<string>();
  const found: string[] = [];
  const queue = group.scripts.map(file => ({ by: 'run by the job', file }));

  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    if (!seen.has(next.file)) {
      seen.add(next.file);

      const visited = visit(next.file, next.by, group, read);

      found.push(...visited.found);
      queue.push(...visited.next);
    }
  }

  return found;
};

const stepsOf = (file: string): { source: string; steps: Step[] }[] => {
  const { jobs = {} } = parse(readFileSync(`${WORKFLOWS}/${file}`, 'utf8')) as {
    jobs?: Record<string, { steps?: Step[] }>;
  };

  return Object.entries(jobs).map(([name, job]) => ({
    source: `${file} › ${name}`,
    steps: job.steps ?? [],
  }));
};

const actionsIn = (): { source: string; steps: Step[] }[] =>
  readdirSync(ACTIONS)
    .filter(name => existsSync(`${ACTIONS}/${name}/action.yml`))
    .map(name => ({
      source: name,
      steps:
        (
          parse(readFileSync(`${ACTIONS}/${name}/action.yml`, 'utf8')) as {
            runs: { steps?: Step[] };
          }
        ).runs.steps ?? [],
    }));

const groups = (): { group: Group; source: string }[] =>
  [
    ...readdirSync(WORKFLOWS)
      .filter(file => file.endsWith('.yml'))
      .flatMap(stepsOf),
    ...actionsIn(),
  ].flatMap(({ source, steps }) =>
    groupsOf(steps).map(group => ({ group, source }))
  );

const repo: Reader = file =>
  existsSync(file) ? readFileSync(file, 'utf8') : undefined;

const tree =
  (files: Record<string, string>): Reader =>
  file =>
    files[file];

describe('the sparse checkouts of the workflows and actions', () => {
  it('hold each file that the scripts they run import', () => {
    const all = groups();

    expect(all.map(({ source }) => source)).toEqual(
      expect.arrayContaining([
        'claude-build.yml › approve',
        'claude-run.yml › gate',
        'claude-run.yml › own',
        'claude-run.yml › run',
        'claude-code-review.yml › claude-review',
        'claude-code-review.yml › count',
        'claude-recheck.yml › recheck',
        'claude-respond.yml › rerun',
        'keep-claude-output',
        'run-summary',
      ])
    );
    expect(
      all.find(({ source }) => source === 'claude-build.yml › approve')?.group
        .scripts
    ).toEqual(['scripts/agent-approve.mts']);
    expect(
      all.flatMap(({ group, source }) =>
        problems(group, repo).map(problem => `${source}: ${problem}`)
      )
    ).toEqual([]);
  });
});

describe('groupsOf', () => {
  it('takes the sparse paths and the scripts that run from the checkout', () => {
    expect(
      groupsOf([
        {
          uses: 'actions/checkout@abc',
          with: { ref: 'main', 'sparse-checkout': 'scripts\n.nvmrc\n' },
        },
        { run: 'node scripts/a.mts "$NUMBER" && node scripts/a.mts' },
        { run: 'node other/b.mts' },
      ])
    ).toEqual([
      {
        archive: false,
        scripts: ['scripts/a.mts'],
        sparse: ['scripts', '.nvmrc'],
      },
    ]);
  });

  it('reads a script under the `path` of the checkout from that folder', () => {
    expect(
      groupsOf([
        {
          uses: 'actions/checkout@abc',
          with: { path: '.copy', 'sparse-checkout': 'scripts' },
        },
        { run: 'node .copy/scripts/a.mts out.json' },
        { run: 'node scripts/b.mts' },
      ])
    ).toEqual([
      { archive: false, scripts: ['scripts/a.mts'], sparse: ['scripts'] },
    ]);
  });

  it('reads a script that runs with flags', () => {
    expect(
      groupsOf([
        {
          uses: 'actions/checkout@abc',
          with: { 'sparse-checkout': 'scripts' },
        },
        { run: 'node --no-warnings --env-file=.env scripts/a.mts' },
      ])
    ).toEqual([
      { archive: false, scripts: ['scripts/a.mts'], sparse: ['scripts'] },
    ]);
  });

  it('reads a `git archive` copy as a group with its paths and folder', () => {
    expect(
      groupsOf([
        {
          run: [
            'git fetch --depth=1 origin main',
            'mkdir .copy',
            'git archive FETCH_HEAD scripts .nvmrc | tar -x -C .copy',
          ].join('\n'),
        },
        { run: 'node .copy/scripts/a.mts "$NUMBER"' },
        { run: 'node scripts/b.mts' },
      ])
    ).toEqual([
      {
        archive: true,
        scripts: ['scripts/a.mts'],
        sparse: ['scripts', '.nvmrc'],
      },
    ]);
  });

  it('skips a step with no sparse checkout and no `git archive` copy', () => {
    expect(
      groupsOf([
        { run: 'git fetch origin main' },
        { uses: 'actions/cache@abc' },
      ])
    ).toEqual([]);
  });

  it('skips a checkout with no sparse list', () => {
    expect(
      groupsOf([
        { uses: 'actions/checkout@abc' },
        { run: 'node scripts/a.mts' },
      ])
    ).toEqual([]);
  });
});

describe('problems', () => {
  const group = {
    archive: false,
    scripts: ['scripts/a.mts'],
    sparse: ['scripts', '.nvmrc'],
  };
  const copy = { ...group, archive: true };

  it('holds a root file in a sparse checkout, and only a listed one in an archive copy', () => {
    const files = {
      'package.json': '{}',
      'scripts/a.mts': "import '#ks/package.json';",
    };

    expect(problems(group, tree(files))).toEqual([]);
    expect(problems(copy, tree(files))).toEqual([
      'scripts/a.mts imports #ks/ and the copy has no package.json (run by the job)',
      'package.json is outside the sparse checkout (imported by scripts/a.mts)',
    ]);
  });

  it('needs package.json in an archive copy that resolves a #ks/ import', () => {
    const files = {
      'package.json': '{}',
      'scripts/a.mts': "import { b } from '#ks/scripts/b.mts';",
      'scripts/b.mts': 'export const b = 1;',
    };

    expect(problems(copy, tree(files))).toEqual([
      'scripts/a.mts imports #ks/ and the copy has no package.json (run by the job)',
    ]);
    expect(
      problems(
        { ...copy, sparse: [...copy.sparse, 'package.json'] },
        tree(files)
      )
    ).toEqual([]);
  });

  it('needs no package.json in an archive copy that imports with a relative path', () => {
    expect(
      problems(
        copy,
        tree({
          'scripts/a.mts': "import { b } from './b.mts';",
          'scripts/b.mts': 'export const b = 1;',
        })
      )
    ).toEqual([]);
  });

  it('finds none when each import is under a sparse path', () => {
    expect(
      problems(
        group,
        tree({
          'package.json': '{}',
          'scripts/a.mts': [
            "import { readFileSync } from 'node:fs';",
            "import { b } from '#ks/scripts/b.mts';",
            "import { c } from './c.mts';",
          ].join('\n'),
          'scripts/b.mts': 'export const b = 1;',
          'scripts/c.mts': "import { n } from '#ks/package.json';",
        })
      )
    ).toEqual([]);
  });

  it('names the file outside the checkout and the file that imports it', () => {
    expect(
      problems(
        group,
        tree({
          'scripts/a.mts': "import { x } from '#ks/lib/design/system.mts';",
        })
      )
    ).toEqual([
      'lib/design/system.mts is outside the sparse checkout (imported by scripts/a.mts)',
    ]);
  });

  it('follows the imports of an import, to any depth', () => {
    expect(
      problems(
        group,
        tree({
          'scripts/a.mts': "import { b } from '#ks/scripts/b.mts';",
          'scripts/b.mts': "import { c } from './c.mts';",
          'scripts/c.mts': "import { d } from '#ks/lib/d.mts';",
        })
      )
    ).toEqual([
      'lib/d.mts is outside the sparse checkout (imported by scripts/c.mts)',
    ]);
  });

  it('reads an import that spans lines and one that has no names', () => {
    expect(
      problems(
        group,
        tree({
          'scripts/a.mts': [
            'import {',
            '  one,',
            '  two,',
            "} from '#ks/lib/one.mts';",
            "import '#ks/lib/two.mts';",
          ].join('\n'),
        })
      )
    ).toEqual([
      'lib/one.mts is outside the sparse checkout (imported by scripts/a.mts)',
      'lib/two.mts is outside the sparse checkout (imported by scripts/a.mts)',
    ]);
  });

  it('skips an import of types, which Node erases', () => {
    expect(
      problems(
        group,
        tree({
          'scripts/a.mts': [
            "import type { T } from '#ks/lib/types.ts';",
            'import type {',
            '  U,',
            "} from '#ks/lib/more.ts';",
            "export type { V } from '#ks/lib/other.ts';",
          ].join('\n'),
        })
      )
    ).toEqual([]);
  });

  // lib/design/bundle.mts holds the text of imports in template strings.
  it('skips an import that only the text of a template string holds', () => {
    expect(
      problems(
        group,
        tree({
          'scripts/a.mts': [
            "export const ONE = `import a from 'b';`;",
            'export const TWO = (root: string) =>',
            "  `export { x } from '${root}/y';`;",
          ].join('\n'),
        })
      )
    ).toEqual([]);
  });

  it('names a package, which the job does not install', () => {
    expect(
      problems(
        group,
        tree({ 'scripts/a.mts': "import { parse } from 'yaml';" })
      )
    ).toEqual(['scripts/a.mts imports the package yaml (run by the job)']);
  });

  it('names a file that does not exist', () => {
    expect(
      problems(
        group,
        tree({ 'scripts/a.mts': "import { b } from '#ks/scripts/b.mts';" })
      )
    ).toEqual(['scripts/b.mts does not exist (imported by scripts/a.mts)']);
  });

  it('stops at a cycle', () => {
    expect(
      problems(
        group,
        tree({
          'scripts/a.mts': "import { b } from './b.mts';",
          'scripts/b.mts': "import { a } from './a.mts';",
        })
      )
    ).toEqual([]);
  });
});
