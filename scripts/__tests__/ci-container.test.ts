import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { runScript } from '@ks/scripts/__tests__/run-script';

const IMAGE = 'registry.example/playwright:v1-noble@sha256:abc';
const POSTGRES = ['KEY_ONE=one', 'KEY_TWO=two', 'KEY_THREE=three'];
const LOCK = 'ks-ci-container.lock';
const GUARD = `${LOCK}.takeover`;

// A copy of the launcher runs in a temp tree with a fake ci-postgres.sh. The real script deletes
// /tmp/ci-postgres, and the CI `test-shard` jobs use that folder. The fake logs the GITHUB_ENV that it sees.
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
    `#!/usr/bin/env bash\necho "ci-postgres $* GITHUB_ENV=\${GITHUB_ENV-unset}" >> "$LOG"\nprintf '%s\\n' ${POSTGRES.join(' ')}\n`,
    { mode: 0o755 }
  );
  writeFileSync(join(dir, 'docker/playwright/Dockerfile'), `FROM ${IMAGE}\n`);
  writeFileSync(join(dir, '.nvmrc'), '24\n');

  for (const file of envFiles) {
    writeFileSync(join(dir, file), 'SECRET=1\n');
  }

  return dir;
};

// The fake docker logs each call. The run of the inside script is the launcher's main run.
// With DOCKER_DOWN set, `docker info` prints an error and fails, as it does when Docker does not answer.
const DOCKER_ERROR = 'Cannot connect to the Docker daemon';
const DOCKER = `echo "docker $*" | tr '\\n' ' ' >> "$LOG"
echo >> "$LOG"
case "$*" in
  info*) [ -z "\${DOCKER_DOWN:-}" ] || { echo '${DOCKER_ERROR}' >&2; exit 1; } ;;
  *ci-container-inside*) exit "\${RUN_STATUS:-0}" ;;
esac`;

// A lock that a launcher holds is a symlink to the PID of that launcher. The vitest worker is
// alive, and the PID of the dead one is above every PID that a system hands out.
const DEAD_PID = '999999999';

// A symlink to a PID is a dangling link, so `existsSync` would say it is gone.
const held = (path: string) => {
  try {
    lstatSync(path);

    return true;
  } catch {
    return false;
  }
};

const launch = (
  args: string,
  {
    arch = 'x86_64',
    down = false,
    envFiles = [] as string[],
    githubEnv = false,
    guard = undefined as 'dead' | 'live' | undefined,
    lock = undefined as 'dead' | 'live' | undefined,
    status = '0',
  } = {}
) => {
  const dir = tree(envFiles);
  const pid = (state: 'dead' | 'live') =>
    state === 'live' ? String(process.pid) : DEAD_PID;

  if (lock) {
    symlinkSync(pid(lock), join(dir, LOCK));
  }

  if (guard) {
    symlinkSync(pid(guard), join(dir, GUARD));
  }

  const result = runScript(
    `bash "$TREE/scripts/ci-container.sh" ${args}`,
    { docker: DOCKER, uname: `echo ${arch}` },
    {
      DOCKER_DOWN: down ? '1' : '',
      GITHUB_ENV: githubEnv ? 'set-by-actions' : '',
      RUN_STATUS: status,
      TMPDIR: dir,
      TREE: dir,
    }
  );

  return { ...result, guard: join(dir, GUARD), lock: join(dir, LOCK) };
};

const mainRun = (log: string) =>
  log.split('\n').find(line => line.includes('ci-container-inside')) ?? '';

describe('scripts/ci-container.sh', () => {
  it('is executable', () => {
    expect(
      statSync(join(process.cwd(), 'scripts/ci-container.sh')).mode & 0o111
    ).not.toBe(0);
  });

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
    'stops with the Docker error for %s when Docker does not answer',
    script => {
      const { log, status, stderr } = launch(script, { down: true });

      expect(status).toBe(1);
      expect(stderr).toContain('Docker did not answer');
      expect(stderr).toContain(DOCKER_ERROR);
      expect(log).toContain('docker info');
      expect(log).not.toContain('docker run');
      expect(log).not.toContain('ci-postgres');
    }
  );

  it.each(['design:shots', 'design:gallery', 'design:check', 'map:texture'])(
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

  // C1684: an arm64 export writes the same bytes as the amd64 export of CI.
  it.each([
    ['x86_64', 'amd64'],
    ['arm64', 'arm64'],
  ])('runs design:export on the platform of a %s host', (arch, platform) => {
    const run = mainRun(launch('design:export', { arch }).log);

    expect(run).toContain(`--platform linux/${platform}`);
    expect(run).toContain(`ks-ci-node-modules-${platform}:`);
  });

  it('runs the inside script with the npm script and its arguments', () => {
    expect(mainRun(launch('design:check').log)).toMatch(
      / bash scripts\/ci-container-inside\.sh design:check\s*$/
    );
    expect(mainRun(launch('design:gallery --update-snapshots').log)).toMatch(
      / bash scripts\/ci-container-inside\.sh design:gallery --update-snapshots\s*$/
    );
  });

  it('gives the container an init process, so Ctrl-C reaches each process', () => {
    expect(mainRun(launch('design:check').log)).toContain('--init');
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

  it.each([
    ['design:check', 'x86_64', 'amd64'],
    ['design:check', 'arm64', 'amd64'],
    ['e2e', 'arm64', 'arm64'],
  ])(
    'gives each volume to user 1001 on the platform of the run (%s on %s)',
    (script, arch, platform) => {
      const { log } = launch(script, { arch });
      const lines = log.split('\n');
      const chown = lines.findIndex(line => line.includes('chown'));

      expect(chown).toBeGreaterThanOrEqual(0);
      expect(lines[chown]).toContain('--user 0');
      expect(lines[chown]).toContain(`--platform linux/${platform}`);
      expect(lines[chown]).toContain('1001:1001');
      expect(chown).toBeLessThan(
        lines.findIndex(line => line.includes('ci-container-inside'))
      );
    }
  );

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

  describe('the lock', () => {
    it('stops a second run while a live launcher holds the lock', () => {
      const { log, status, stderr } = launch('design:check', { lock: 'live' });

      expect(status).toBe(1);
      expect(stderr).toContain('Another run of the launcher is active');
      expect(log).not.toContain('docker run');
    });

    it('stops a second e2e run before it starts Postgres', () => {
      const { log, status } = launch('e2e', { lock: 'live' });

      expect(status).toBe(1);
      expect(log).not.toContain('ci-postgres');
      expect(log).not.toContain('docker rm');
    });

    it('takes over the lock of a launcher that is gone', () => {
      const { log, status } = launch('design:check', { lock: 'dead' });

      expect(status).toBe(0);
      expect(mainRun(log)).not.toBe('');
    });

    // Two launchers that see a dead PID must not both take the lock. Only one at a time may replace it.
    it('leaves a stale lock alone while a live launcher replaces it, and names that launcher', () => {
      const { guard, lock, log, status, stderr } = launch('design:check', {
        guard: 'live',
        lock: 'dead',
      });

      expect(status).toBe(1);
      expect(stderr).toContain(`PID ${process.pid}`);
      expect(held(lock)).toBe(true);
      expect(held(guard)).toBe(true);
      expect(log).not.toContain('docker run');
    });

    it('removes the guard of a launcher that was killed, and takes the lock', () => {
      const { guard, log, status } = launch('design:check', {
        guard: 'dead',
        lock: 'dead',
      });

      expect(status).toBe(0);
      expect(held(guard)).toBe(false);
      expect(mainRun(log)).not.toBe('');
    });

    it('removes the guard after it replaces a stale lock', () => {
      expect(held(launch('design:check', { lock: 'dead' }).guard)).toBe(false);
    });

    it.each([
      ['design:check', '0'],
      ['design:check', '7'],
      ['e2e', '0'],
      ['e2e', '1'],
    ])('is gone after %s with the container status %s', (script, status) => {
      expect(held(launch(script, { status }).lock)).toBe(false);
    });

    it('stays when a live launcher holds it, and the message names its PID', () => {
      const { lock, stderr } = launch('design:check', { lock: 'live' });

      expect(held(lock)).toBe(true);
      expect(stderr).toContain(`PID ${process.pid}`);
    });

    it('names --wait in the message', () => {
      expect(launch('design:check', { lock: 'live' }).stderr).toContain(
        '--wait'
      );
    });

    describe('with --wait', () => {
      // A run that holds the lock for 1 s, then ends. The launcher polls every 0.1 s.
      const waitFor = (script: string) => {
        const dir = tree();

        return runScript(
          `sleep 1 & ln -s $! "$TREE/${LOCK}"; bash "$TREE/scripts/ci-container.sh" --wait ${script}`,
          { docker: DOCKER, uname: 'echo x86_64' },
          {
            DOCKER_DOWN: '',
            GITHUB_ENV: '',
            KS_LOCK_POLL: '0.1',
            RUN_STATUS: '0',
            TMPDIR: dir,
            TREE: dir,
          },
          []
        );
      };

      it('waits for a live launcher, says so, then runs', () => {
        const { log, status, stderr } = waitFor('design:check');

        expect(status).toBe(0);
        expect(stderr).toContain('Waiting for the launcher run of PID');
        expect(mainRun(log)).not.toBe('');
      });

      it('says it waits once, however long the wait', () => {
        expect(waitFor('design:check').stderr.match(/Waiting/g)).toHaveLength(
          1
        );
      });

      it('does not wait when no launcher holds the lock', () => {
        const { log, status, stderr } = launch('--wait design:check');

        expect(status).toBe(0);
        expect(stderr).not.toContain('Waiting');
        expect(mainRun(log)).not.toBe('');
      });

      it('still prints the usage for an unknown script', () => {
        const { status, stderr } = launch('--wait test');

        expect(status).toBe(1);
        expect(stderr).toContain('Usage: ');
        expect(stderr).toContain('[--wait]');
      });
    });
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
    });

    it('hides GITHUB_ENV from ci-postgres.sh, which then prints its variables', () => {
      const { log } = launch('e2e', { githubEnv: true });

      expect(log).toContain('ci-postgres e2e GITHUB_ENV=unset');
      expect(mainRun(log)).toContain('--env KEY_ONE=one');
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
