import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { runScript } from '@ks/scripts/__tests__/run-script';

const IMAGE = 'registry.example/playwright:v1-noble@sha256:abc';
const POSTGRES = ['KEY_ONE=one', 'KEY_TWO=two', 'KEY_THREE=three'];

// A copy of the launcher in a temp tree, with a fake ci-postgres.sh: the real one deletes
// /tmp/ci-postgres, which the CI `test` job uses while `npm test` runs.
const tree = (envFiles: string[] = []) => {
  const dir = mkdtempSync(join(tmpdir(), 'ci-container-'));

  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'docker/playwright'), { recursive: true });
  copyFileSync(
    join(process.cwd(), 'scripts/ci-container.sh'),
    join(dir, 'scripts/ci-container.sh')
  );
  writeFileSync(
    join(dir, 'scripts/ci-postgres.sh'),
    `#!/usr/bin/env bash\necho "ci-postgres $*" >> "$LOG"\nprintf '%s\\n' ${POSTGRES.join(' ')}\n`,
    { mode: 0o755 }
  );
  writeFileSync(join(dir, 'docker/playwright/Dockerfile'), `FROM ${IMAGE}\n`);
  writeFileSync(join(dir, '.nvmrc'), '24\n');

  for (const file of envFiles) {
    writeFileSync(join(dir, file), 'SECRET=1\n');
  }

  return dir;
};

// The fake docker logs each call. The run that holds `npm ci` is the launcher's main run.
// With DOCKER_DOWN set, `docker info` fails, as it does when Docker Desktop is not running.
const DOCKER = `echo "docker $*" | tr '\\n' ' ' >> "$LOG"
echo >> "$LOG"
case "$*" in
  info*) [ -z "\${DOCKER_DOWN:-}" ] || exit 1 ;;
  *"npm ci"*) exit "\${RUN_STATUS:-0}" ;;
esac`;

const launch = (
  args: string,
  {
    arch = 'x86_64',
    down = false,
    envFiles = [] as string[],
    status = '0',
  } = {}
) =>
  runScript(
    `bash "$TREE/scripts/ci-container.sh" ${args}`,
    { docker: DOCKER, uname: `echo ${arch}` },
    {
      DOCKER_DOWN: down ? '1' : '',
      RUN_STATUS: status,
      TREE: tree(envFiles),
    }
  );

const mainRun = (log: string) =>
  log.split('\n').find(line => line.includes('npm ci')) ?? '';

describe('scripts/ci-container.sh', () => {
  it.each(['', 'test', 'design:unknown'])(
    'prints the usage and exits 1 for the script "%s"',
    script => {
      const result = launch(script);

      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Usage:');
      expect(result.log).toBe('');
    }
  );

  it.each(['design:check', 'e2e'])(
    'stops with a message for %s when Docker is not running',
    script => {
      const { log, status, stderr } = launch(script, { down: true });

      expect(status).toBe(1);
      expect(stderr).toContain('Docker is not running');
      expect(log).toContain('docker info');
      expect(log).not.toContain('docker run');
      expect(log).not.toContain('ci-postgres');
    }
  );

  it.each(['design:export', 'design:shots', 'design:gallery', 'design:check'])(
    'runs %s on linux/amd64 with the image of the FROM line',
    script => {
      const { log, status } = launch(script, { arch: 'arm64' });
      const run = mainRun(log);

      expect(status).toBe(0);
      expect(run).toContain('--platform linux/amd64');
      expect(run).toContain(IMAGE);
      expect(run).toContain('--user 1001');
      expect(run).toContain('--rm');
      expect(log).not.toContain('ci-postgres');
    }
  );

  it('passes the extra arguments after --', () => {
    const { log } = launch('design:gallery --update-snapshots');

    expect(mainRun(log)).toMatch(
      /design:gallery --update-snapshots$|design:gallery --update-snapshots /
    );
  });

  it('mounts the repo at the path of the CI checkout, with the volumes of the platform', () => {
    const run = mainRun(launch('design:check').log);

    expect(run).toContain(':/__w/kinscape/kinscape');
    expect(run).toContain('ks-ci-node-modules-amd64:');
    expect(run).toContain('ks-ci-next-amd64:');
    expect(run).toContain('ks-ci-node-amd64:');
    expect(run).toContain('ks-ci-npm-cache:/tmp/npm-cache');
    expect(run).toContain('npm_config_cache=/tmp/npm-cache');
    expect(run).toContain('CI=1');
  });

  it('gives each volume to user 1001 before the run', () => {
    const { log } = launch('design:check');
    const lines = log.split('\n');
    const chown = lines.findIndex(line => line.includes('chown'));

    expect(chown).toBeGreaterThanOrEqual(0);
    expect(lines[chown]).toContain('--user 0');
    expect(lines[chown]).toContain('1001:1001');
    expect(chown).toBeLessThan(
      lines.findIndex(line => line.includes('npm ci'))
    );
  });

  it('hides each .env file of the host', () => {
    const run = mainRun(
      launch('design:check', { envFiles: ['.env', '.env.local'] }).log
    );

    expect(run).toContain('/dev/null:/__w/kinscape/kinscape/.env:ro');
    expect(run).toContain('/dev/null:/__w/kinscape/kinscape/.env.local:ro');
  });

  it('hides no file when the host has no .env file', () => {
    expect(mainRun(launch('design:check').log)).not.toContain(
      '--volume /dev/null:'
    );
  });

  it('exits with the status of the container', () => {
    expect(launch('design:check', { status: '7' }).status).toBe(7);
  });

  describe('e2e', () => {
    it.each([
      ['x86_64', 'amd64'],
      ['aarch64', 'arm64'],
      ['arm64', 'arm64'],
    ])('runs on the native platform of a %s host', (arch, platform) => {
      const run = mainRun(launch('e2e', { arch }).log);

      expect(run).toContain(`--platform linux/${platform}`);
      expect(run).toContain(`ks-ci-node-modules-${platform}:`);
    });

    it('starts Postgres, joins its network and passes its variables', () => {
      const { log } = launch('e2e');
      const run = mainRun(log);

      expect(log).toContain('ci-postgres e2e');
      expect(run).toContain('--network container:ks-ci-postgres');
      // eslint-disable-next-line sonarjs/publicly-writable-directories -- the path that scripts/ci-postgres.sh writes
      expect(run).toContain('/tmp/ci-postgres:/tmp/ci-postgres:ro');

      for (const variable of POSTGRES) {
        expect(run).toContain(`--env ${variable}`);
      }

      expect(run).toContain('E2E_SPLIT=1');
      expect(run).toContain('KINSCAPE_MEMORY_SIGN_IN=1');
      expect(run).toContain('db:migrate');
      expect(run).toContain('scripts/seed-ci.mts');
    });

    it('removes the Postgres container after a passing run', () => {
      expect(launch('e2e').log).toContain('docker rm --force ks-ci-postgres');
    });

    it('removes the Postgres container after a failed run', () => {
      const { log, status } = launch('e2e', { status: '1' });

      expect(status).toBe(1);
      expect(log).toContain('docker rm --force ks-ci-postgres');
    });

    it('does not start Postgres for a design command', () => {
      expect(launch('design:check').log).not.toContain(
        'docker rm --force ks-ci-postgres'
      );
    });
  });
});
