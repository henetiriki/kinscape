#!/usr/bin/env bash
# Runs a design command or the e2e tests in the CI Playwright image on a local machine.
#
# Usage: scripts/ci-container.sh design:export|design:shots|design:gallery|design:check|e2e [args]
#   Each extra argument goes to the npm script after `--`: design:gallery --update-snapshots.
#   A design command runs on linux/amd64, as the CI runner does. e2e runs on the platform of the host.
#   e2e starts the Postgres of scripts/ci-postgres.sh and removes it when the launcher ends.
#
# CI is still the proof: the workflows decide what passes. The sandbox of a Claude session has no Docker.
set -euo pipefail

IMAGE="$(sed -n 's/^FROM //p' "$(dirname "$0")/../docker/playwright/Dockerfile")"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# The path of the CI checkout: each path that a command writes is then the same as in CI.
WORK=/__w/kinscape/kinscape
POSTGRES=ks-ci-postgres
CERTS=/tmp/ci-postgres

script="${1:-}"

case "$script" in
  design:export | design:shots | design:gallery | design:check | e2e) shift ;;
  *)
    echo "Usage: $0 design:export|design:shots|design:gallery|design:check|e2e [args]" >&2
    exit 1
    ;;
esac

# Every step below needs the daemon, and the error of `docker run` without it is hard to read.
if ! docker info >/dev/null 2>&1; then
  echo 'Docker is not running. Start Docker Desktop, then run this again.' >&2
  exit 1
fi

case "$(uname -m)" in
  aarch64 | arm64) host=arm64 ;;
  *) host=amd64 ;;
esac

# Only e2e compares no pixels, so only e2e leaves the amd64 platform of the design commands.
if [[ "$script" == e2e ]]; then
  arch="$host"
else
  arch=amd64
fi

# node_modules holds native binaries, so each platform has its own volumes.
modules="ks-ci-node-modules-$arch"
next="ks-ci-next-$arch"
node="ks-ci-node-$arch"
cache=ks-ci-npm-cache

# Docker makes a new volume as root, and npm ci runs as user 1001.
docker run --rm --user 0 \
  --volume "$modules:/v/modules" --volume "$next:/v/next" \
  --volume "$node:/v/node" --volume "$cache:/v/cache" \
  --entrypoint chown "$IMAGE" 1001:1001 /v/modules /v/next /v/node /v/cache

flags=(
  --rm --user 1001 --platform "linux/$arch"
  --volume "$ROOT:$WORK" --workdir "$WORK"
  --volume "$modules:$WORK/node_modules" --volume "$next:$WORK/.next"
  --volume "$node:/opt/ks-node" --volume "$cache:/tmp/npm-cache"
  --env npm_config_cache=/tmp/npm-cache --env HOME=/tmp/home
  # Playwright then takes the CI limits and starts its own servers.
  --env CI=1
)

# Next.js and db:migrate read these files, and CI has none.
for file in "$ROOT"/.env "$ROOT"/.env*.local; do
  if [[ -f "$file" ]]; then
    flags+=(--volume "/dev/null:$WORK/$(basename "$file"):ro")
  fi
done

if [[ "$script" == e2e ]]; then
  trap 'docker rm --force "$POSTGRES" >/dev/null 2>&1 || true' EXIT INT TERM

  # The certificate names localhost, so the container shares the network of Postgres.
  vars="$("$(dirname "$0")/ci-postgres.sh" e2e)"

  while IFS= read -r line; do
    flags+=(--env "$line")
  done <<<"$vars"

  flags+=(
    --network "container:$POSTGRES" --volume "$CERTS:$CERTS:ro"
    --env E2E_SPLIT=1 --env KINSCAPE_MEMORY_SIGN_IN=1
  )
fi

# The steps in the container. $1 is the npm script, the rest are its arguments.
inside='
set -euo pipefail
major="$(sed -E "s/^v?([0-9]+).*/\1/" .nvmrc)"
case "$(uname -m)" in aarch64) node_arch=arm64 ;; *) node_arch=x64 ;; esac

# The Node of .nvmrc, as setup-node installs it in CI. The volume keeps it between runs.
if ! /opt/ks-node/bin/node --version 2>/dev/null | grep -q "^v${major}\."; then
  base="https://nodejs.org/dist/latest-v${major}.x"
  curl -fsSL "$base/SHASUMS256.txt" -o /tmp/SHASUMS256.txt
  line="$(grep -E " node-v[0-9.]+-linux-${node_arch}\.tar\.gz$" /tmp/SHASUMS256.txt)"
  file="${line##* }"
  curl -fsSL "$base/$file" -o "/tmp/$file"
  (cd /tmp && echo "$line" | sha256sum --check --status)
  tar -xzf "/tmp/$file" -C /opt/ks-node --strip-components=1
fi
export PATH="/opt/ks-node/bin:$PATH"
mkdir -p "$HOME"

npm ci
if [ "$1" = e2e ]; then
  npm run db:migrate
  node scripts/seed-ci.mts
fi
npm run "$1" -- "${@:2}"
'

# Keep the status: the trap removes Postgres, and the launcher exits with the status of the container.
status=0
docker run "${flags[@]}" "$IMAGE" bash -c "$inside" ci-container "$script" "$@" || status=$?

exit "$status"
