import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { filesNaming, fromLines } from '@ks/scripts/__tests__/dockerfile';

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), 'utf8');

const DOCKERFILE = 'docker/playwright/Dockerfile';
const FROM =
  /^FROM mcr\.microsoft\.com\/playwright:v([^\s@-]+)-noble@sha256:[0-9a-f]{64}$/;

describe('the Playwright container image', () => {
  const playwright: string = JSON.parse(read('package.json')).devDependencies[
    '@playwright/test'
  ];
  const from = fromLines(DOCKERFILE);

  it(`is pinned by tag and digest, alone on the one FROM line of ${DOCKERFILE}`, () => {
    expect(
      from,
      `${DOCKERFILE} needs one FROM mcr.microsoft.com/playwright:v<version>-noble@sha256:<digest> line`
    ).toHaveLength(1);
    expect(from[0]).toMatch(FROM);
  });

  it('has the version of @playwright/test in package.json', () => {
    expect(
      from[0]?.match(FROM)?.[1],
      `${DOCKERFILE} has ${from[0]} but package.json pins @playwright/test ${playwright}: bump both together`
    ).toBe(playwright);
  });

  it('has no pin file besides the Dockerfile', () => {
    expect(existsSync(join(root, '.github/playwright-image'))).toBe(false);
  });

  // A job's container can't read a file, so a step reads the FROM line and passes the image on.
  it.each(['ci.yml', 'design-agent-shots.yml'])(
    '%s reads the FROM line of the Dockerfile',
    file => {
      expect(read(`.github/workflows/${file}`)).toContain(
        `run: echo "image=$(sed -n 's/^FROM //p' ${DOCKERFILE})" >> "$GITHUB_OUTPUT"`
      );
    }
  );

  it('is read by scripts/ci-container.sh from the FROM line', () => {
    expect(read('scripts/ci-container.sh')).toContain(
      `sed -n 's/^FROM //p' "$(dirname "$0")/../${DOCKERFILE}"`
    );
  });

  it('is named in its Dockerfile only', () => {
    expect(
      filesNaming(String.raw`mcr\.microsoft\.com/playwright`, DOCKERFILE),
      `these files name the image: read the FROM line of ${DOCKERFILE} instead`
    ).toEqual([]);
  });

  // One Dependabot PR moves the image and @playwright/test together.
  describe('in dependabot.yml', () => {
    const config = parse(read('.github/dependabot.yml')) as {
      'multi-ecosystem-groups': Record<string, unknown>;
      updates: {
        [key: string]: unknown;
        directory?: string;
        groups?: Record<string, unknown>;
        ignore?: Record<string, unknown>[];
        'package-ecosystem': string;
      }[];
    };
    const npmEntries = config.updates.filter(
      update =>
        update['package-ecosystem'] === 'npm' && update.directory === '/'
    );
    const regular = npmEntries.find(update => !update['multi-ecosystem-group']);
    const entry = (ecosystem: string, directory: string) =>
      config.updates.find(
        update =>
          update['package-ecosystem'] === ecosystem &&
          update.directory === directory
      );

    it('has the playwright group', () => {
      expect(config['multi-ecosystem-groups'].playwright).toEqual({
        'commit-message': { prefix: 'chore' },
        labels: ['dependencies'],
        schedule: { interval: 'weekly' },
      });
    });

    it('puts the image entry in the group', () => {
      expect(entry('docker', '/docker/playwright')).toEqual({
        directory: '/docker/playwright',
        'multi-ecosystem-group': 'playwright',
        'package-ecosystem': 'docker',
        patterns: ['*'],
      });
    });

    it('puts only @playwright/test in the npm group entry', () => {
      expect(
        npmEntries.find(update => update['multi-ecosystem-group'])
      ).toEqual({
        cooldown: { exclude: ['@playwright/test'] },
        directory: '/',
        'multi-ecosystem-group': 'playwright',
        'package-ecosystem': 'npm',
        patterns: ['@playwright/test'],
        'versioning-strategy': 'increase',
      });
    });

    // A grouped entry cannot set its own schedule, labels, groups or commit-message.
    it('keeps the schedule, label, prefix and groups in the regular npm entry', () => {
      expect(regular).toMatchObject({
        'commit-message': { prefix: 'chore' },
        labels: ['dependencies'],
        schedule: { interval: 'weekly' },
        'versioning-strategy': 'increase',
      });
      expect(npmEntries).toHaveLength(2);
      expect(regular).not.toHaveProperty('patterns');
      expect(Object.keys(regular?.groups ?? {})).toEqual([
        'next',
        'react',
        'vitest',
        'maplibre',
        'production',
        'development',
      ]);
    });

    // GitHub's docs do not say that a group entry takes this key.
    it('sets the PR limit on each entry outside the group only', () => {
      for (const update of config.updates) {
        const limit = update['multi-ecosystem-group'] ? undefined : 10;

        expect(
          update['open-pull-requests-limit'],
          `${update['package-ecosystem']} ${update.directory ?? update.directories}`
        ).toBe(limit);
      }
    });

    it('ignores @playwright/test in the regular npm entry', () => {
      expect(regular?.ignore).toContainEqual({
        'dependency-name': '@playwright/test',
      });
    });

    it('does not exclude patterns from the development group', () => {
      expect(regular?.groups?.development).not.toHaveProperty(
        'exclude-patterns'
      );
    });
  });
});

// The Claude runs can't write main's cache, so ci-playwright-cache.yml saves the browser there.
// A run restores it only if its key and path match the seed's exactly.
describe('the Playwright browser cache', () => {
  const SEED = 'ci-playwright-cache.yml';
  const keyAndPath = (file: string) => {
    try {
      return read(file)
        .match(
          /name: Cache the Playwright browser\n[\s\S]*?key: (.+)\n\s*path: (.+)/
        )
        ?.slice(1);
    } catch {
      return undefined;
    }
  };
  const reference = keyAndPath('.github/actions/setup-workspace/action.yml');

  it('is cached by setup-workspace', () => {
    expect(reference).toBeDefined();
  });

  it(`is cached by ${SEED} under the same key and path as setup-workspace`, () => {
    expect(
      keyAndPath(`.github/workflows/${SEED}`),
      `${SEED} needs a "Cache the Playwright browser" step with the key and path of setup-workspace`
    ).toEqual(reference);
  });

  it.each(['e2e-shard', 'e2e-perf'])(
    'is cached by the ci.yml %s job under the same key and path as setup-workspace',
    job => {
      const { jobs } = parse(read('.github/workflows/ci.yml')) as {
        jobs: Record<string, { steps: { name?: string; with?: object }[] }>;
      };
      const step = jobs[job]?.steps.find(
        ({ name }) => name === 'Cache the Playwright browser'
      );

      expect(
        step?.with && Object.values(step.with),
        `the ${job} job in ci.yml needs a "Cache the Playwright browser" step with the key and path of setup-workspace, or it misses the cache that main saves`
      ).toEqual(reference);
    }
  );
});
