#!/usr/bin/env bash
# The steps that scripts/ci-container.sh runs in the CI Playwright image.
#
# Usage: scripts/ci-container-inside.sh <npm script> [args]
#   Installs the Node of .nvmrc, runs `npm ci` unless the stamp in node_modules matches, then runs the npm script with the arguments after `--`.
#   e2e also migrates and seeds the database first.
set -euo pipefail

# The volume that keeps Node between runs. A test sets another folder.
NODE_DIR="${KS_NODE_DIR:-/opt/ks-node}"

major="$(sed -E 's/^v?([0-9]+).*/\1/' .nvmrc)"
case "$(uname -m)" in aarch64 | arm64) node_arch=arm64 ;; *) node_arch=x64 ;; esac
base="https://nodejs.org/dist/latest-v${major}.x"

# Installs the newest Node of the major version of .nvmrc, as setup-node does in CI. Each version
# is a folder of NODE_DIR, and `current` points at one. A folder gets its name only when its
# download is whole, so an interrupted install leaves the version in use as it was.
install_node() {
  local sums line file version download

  rm -rf "$NODE_DIR"/.tmp-*

  if ! sums="$(curl -fsSL --max-time 30 "$base/SHASUMS256.txt")"; then
    if [ -x "$NODE_DIR/current/bin/node" ]; then
      echo 'nodejs.org is not reachable. Using the installed Node.' >&2
      return 0
    fi

    echo 'nodejs.org is not reachable, and no Node is installed.' >&2
    return 1
  fi

  if ! line="$(grep -E " node-v[0-9.]+-linux-${node_arch}\.tar\.gz$" <<<"$sums")"; then
    echo "SHASUMS256.txt has no linux-${node_arch} Node for ${major}." >&2
    return 1
  fi

  file="${line##* }"
  version="$(sed -E 's/^node-(v[0-9.]+)-.*/\1/' <<<"$file")"

  if [ ! -d "$NODE_DIR/$version" ]; then
    download="${TMPDIR:-/tmp}"
    curl -fsSL "$base/$file" -o "$download/$file"
    (cd "$download" && echo "$line" | sha256sum --check --status)
    mkdir "$NODE_DIR/.tmp-$version"
    tar -xzf "$download/$file" -C "$NODE_DIR/.tmp-$version" --strip-components=1
    mv "$NODE_DIR/.tmp-$version" "$NODE_DIR/$version"
    rm -f "$download/$file"
  fi

  ln -sfn "$version" "$NODE_DIR/current"
  find "$NODE_DIR" -mindepth 1 -maxdepth 1 -name 'v*' ! -name "$version" -exec rm -rf {} +
}

install_node
export PATH="$NODE_DIR/current/bin:$PATH"
mkdir -p "$HOME"

# The stamp of the last good `npm ci`: the hash of the lock file and the Node version. Delete it
# first, so an `npm ci` that stops before its end leaves no stamp.
stamp=node_modules/.ks-lock
want="$(sha256sum package-lock.json | cut -d' ' -f1) $(node --version)"

if [ "$(cat "$stamp" 2>/dev/null || true)" != "$want" ]; then
  rm -f "$stamp"
  npm ci
  mkdir -p node_modules
  echo "$want" >"$stamp"
fi

if [ "$1" = e2e ]; then
  npm run db:migrate
  node scripts/seed-ci.mts
fi

npm run "$1" -- "${@:2}"
