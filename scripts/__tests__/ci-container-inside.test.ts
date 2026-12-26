import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readlinkSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { runScript } from '@ks/scripts/__tests__/run-script';

// The listing of nodejs.org for one version: a line for each platform, as SHASUMS256.txt has.
const sums = (version: string) =>
  ['x64', 'arm64']
    .map(arch => `abc123  node-${version}-linux-${arch}.tar.gz`)
    .concat(`def456  node-${version}-darwin-arm64.tar.gz`)
    .join('\n');

// The fake Node answers `--version` and logs each other call.
const NODE = `[ "$1" != --version ] || { echo "\${NODE_V:-v24.1.0}"; exit 0; }
echo "node $*" >> "$LOG"`;

// The fake tar writes that Node, so a run can use the Node that it installed.
const FAKES = {
  curl: `echo "curl $*" >> "$LOG"
[ -z "\${CURL_FAIL:-}" ] || exit 22
case "$*" in
  *SHASUMS256.txt*) printf '%s\\n' "$SUMS" ;;
  *) while [ $# -gt 0 ]; do [ "$1" = -o ] && : > "$2"; shift; done ;;
esac`,
  node: NODE,
  npm: `echo "npm $*" >> "$LOG"
[ -z "\${NPM_FAIL:-}" ] || exit 1`,
  sha256sum: `case "$*" in
  *--check*) echo "sha256sum $*" >> "$LOG"; cat > /dev/null; exit "\${SHA_STATUS:-0}" ;;
  *) echo "\${LOCK_SUM:-lock-a}  $1" ;;
esac`,
  tar: `echo "tar $*" >> "$LOG"
while [ $# -gt 0 ]; do [ "$1" = -C ] && dir="$2"; shift; done
mkdir -p "$dir/bin"
cat > "$dir/bin/node" <<'EOF'
#!/bin/sh
${NODE}
EOF
chmod +x "$dir/bin/node"`,
  uname: 'echo "$ARCH"',
};

type Tree = { nodeDir: string; tree: string };

// A copy of the script in a temp tree with an .nvmrc and a folder for Node. `installed` names a
// version that the folder already holds.
const treeWith = ({
  installed,
  nvmrc = '24\n',
}: { installed?: string; nvmrc?: string } = {}): Tree => {
  const tree = mkdtempSync(join(tmpdir(), 'ci-inside-'));
  const nodeDir = join(tree, 'node');

  mkdirSync(join(tree, 'scripts'));
  mkdirSync(nodeDir);
  copyFileSync(
    join(process.cwd(), 'scripts/ci-container-inside.sh'),
    join(tree, 'scripts/ci-container-inside.sh')
  );
  writeFileSync(join(tree, '.nvmrc'), nvmrc);

  if (installed) {
    mkdirSync(join(nodeDir, installed, 'bin'), { recursive: true });
    writeFileSync(
      join(nodeDir, installed, 'bin/node'),
      `#!/bin/sh\n${NODE}\n`,
      { mode: 0o755 }
    );
    symlinkSync(installed, join(nodeDir, 'current'));
  }

  writeFileSync(join(tree, 'package-lock.json'), '{}');

  return { nodeDir, tree };
};

const run = (
  args: string,
  { nodeDir, tree }: Tree,
  {
    arch = 'x86_64',
    env = {} as Record<string, string>,
    newest = 'v24.1.0',
  } = {}
) =>
  runScript(
    `cd "$TREE" && bash scripts/ci-container-inside.sh ${args}`,
    FAKES,
    {
      ARCH: arch,
      HOME: tree,
      KS_NODE_DIR: nodeDir,
      SUMS: sums(newest),
      TMPDIR: tree,
      TREE: tree,
      ...env,
    }
  );

const lines = (log: string) => log.split('\n').filter(Boolean);

describe('scripts/ci-container-inside.sh', () => {
  it('is executable', () => {
    expect(
      statSync(join(process.cwd(), 'scripts/ci-container-inside.sh')).mode &
        0o111
    ).not.toBe(0);
  });

  it('runs a design command after npm ci, with the extra arguments after --', () => {
    const { log, status } = run(
      'design:gallery --update-snapshots',
      treeWith({ installed: 'v24.1.0' })
    );

    expect(status).toBe(0);
    expect(lines(log).filter(line => line.startsWith('npm '))).toEqual([
      'npm ci',
      'npm run design:gallery -- --update-snapshots',
    ]);
  });

  it('migrates and seeds the database before e2e, and only before e2e', () => {
    const e2e = run('e2e', treeWith({ installed: 'v24.1.0' }));
    const design = run('design:check', treeWith({ installed: 'v24.1.0' }));

    expect(lines(e2e.log).filter(line => /^(npm|node) /.test(line))).toEqual([
      'npm ci',
      'npm run db:migrate',
      'node scripts/seed-ci.mts',
      'npm run e2e --',
    ]);
    expect(design.log).not.toContain('db:migrate');
    expect(design.log).not.toContain('seed-ci');
  });

  describe('npm ci stamp', () => {
    const installs = (log: string) =>
      lines(log).filter(line => line === 'npm ci');

    it('runs npm ci once for one lock file and one Node', () => {
      const dirs = treeWith({ installed: 'v24.1.0' });

      expect(installs(run('design:check', dirs).log)).toHaveLength(1);
      expect(installs(run('design:check', dirs).log)).toHaveLength(0);
    });

    it('runs npm ci again when the lock file changes', () => {
      const dirs = treeWith({ installed: 'v24.1.0' });

      run('design:check', dirs);

      const { log } = run('design:check', dirs, {
        env: { LOCK_SUM: 'lock-b' },
      });

      expect(installs(log)).toHaveLength(1);
    });

    it('runs npm ci again when the Node version changes', () => {
      const dirs = treeWith({ installed: 'v24.1.0' });

      run('design:check', dirs);

      const { log } = run('design:check', dirs, { env: { NODE_V: 'v24.2.0' } });

      expect(installs(log)).toHaveLength(1);
    });

    it('runs npm ci again after an npm ci that stopped', () => {
      const dirs = treeWith({ installed: 'v24.1.0' });

      run('design:check', dirs);

      const stopped = run('design:check', dirs, {
        env: { LOCK_SUM: 'lock-b', NPM_FAIL: '1' },
      });

      expect(stopped.status).not.toBe(0);
      expect(existsSync(join(dirs.tree, 'node_modules/.ks-lock'))).toBe(false);
      expect(
        installs(run('design:check', dirs, { env: { LOCK_SUM: 'lock-b' } }).log)
      ).toHaveLength(1);
    });
  });

  describe('Node', () => {
    it.each([
      ['x86_64', 'x64'],
      ['aarch64', 'arm64'],
      ['arm64', 'arm64'],
    ])(
      'installs the newest of the .nvmrc major for a %s machine, after a checksum check',
      (arch, platform) => {
        const dirs = treeWith();
        const { log, status } = run('design:check', dirs, { arch });

        expect(status).toBe(0);
        expect(log).toMatch(
          new RegExp(
            `curl -fsSL https://nodejs\\.org/dist/latest-v24\\.x/node-v24\\.1\\.0-linux-${platform}\\.tar\\.gz -o `
          )
        );
        expect(log).toContain('sha256sum --check --status');
        expect(readlinkSync(join(dirs.nodeDir, 'current'))).toBe('v24.1.0');
        expect(existsSync(join(dirs.nodeDir, 'v24.1.0/bin/node'))).toBe(true);
        expect(readdirSync(dirs.nodeDir).sort()).toEqual([
          'current',
          'v24.1.0',
        ]);
      }
    );

    it('reads the major version from a .nvmrc with a v and a minor version', () => {
      const { log } = run('design:check', treeWith({ nvmrc: 'v22.3.0\n' }), {
        newest: 'v22.9.0',
      });

      expect(log).toContain('/dist/latest-v22.x/node-v22.9.0-linux-x64.tar.gz');
    });

    it('does not download when the newest version is installed', () => {
      const { log, status } = run(
        'design:check',
        treeWith({ installed: 'v24.1.0' })
      );

      expect(status).toBe(0);
      expect(lines(log).filter(line => line.startsWith('curl '))).toHaveLength(
        1
      );
      expect(log).not.toContain('tar ');
    });

    it('switches to a newer version and removes the old one', () => {
      const dirs = treeWith({ installed: 'v24.0.0' });
      const { status } = run('design:check', dirs);

      expect(status).toBe(0);
      expect(readlinkSync(join(dirs.nodeDir, 'current'))).toBe('v24.1.0');
      expect(readdirSync(dirs.nodeDir).sort()).toEqual(['current', 'v24.1.0']);
    });

    it('uses the installed Node when nodejs.org is not reachable', () => {
      const { log, status, stderr } = run(
        'design:check',
        treeWith({ installed: 'v24.0.0' }),
        { env: { CURL_FAIL: '1' } }
      );

      expect(status).toBe(0);
      expect(stderr).toContain('Using the installed Node');
      expect(log).toContain('npm ci');
    });

    it('stops when nodejs.org is not reachable and no Node is installed', () => {
      const { log, status, stderr } = run('design:check', treeWith(), {
        env: { CURL_FAIL: '1' },
      });

      expect(status).toBe(1);
      expect(stderr).toContain('no Node is installed');
      expect(log).not.toContain('npm ci');
    });

    it('stops with a message when the listing has no Node for the platform', () => {
      const { log, status, stderr } = run('design:check', treeWith(), {
        env: { SUMS: 'def456  node-v24.1.0-darwin-arm64.tar.gz' },
      });

      expect(status).toBe(1);
      expect(stderr).toContain('no linux-x64 Node for 24');
      expect(log).not.toContain('npm ci');
    });

    it('keeps the Node in use when the checksum fails', () => {
      const dirs = treeWith({ installed: 'v24.0.0' });
      const { log, status } = run('design:check', dirs, {
        env: { SHA_STATUS: '1' },
      });

      expect(status).not.toBe(0);
      expect(readlinkSync(join(dirs.nodeDir, 'current'))).toBe('v24.0.0');
      expect(existsSync(join(dirs.nodeDir, 'v24.1.0'))).toBe(false);
      expect(log).not.toContain('npm ci');
    });

    it('removes the folder that an interrupted install left', () => {
      const dirs = treeWith();

      mkdirSync(join(dirs.nodeDir, '.tmp-v24.1.0'));
      writeFileSync(join(dirs.nodeDir, '.tmp-v24.1.0/partial'), 'half');

      const { status } = run('design:check', dirs);

      expect(status).toBe(0);
      expect(readdirSync(dirs.nodeDir).sort()).toEqual(['current', 'v24.1.0']);
    });
  });
});
