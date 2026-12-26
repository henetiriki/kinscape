#!/usr/bin/env bash
# Runs a design command, map:texture or the e2e tests in the CI Playwright image on a local machine.
#
# Usage: scripts/ci-container.sh [--wait] design:export|design:shots|design:gallery|design:check|map:texture|e2e [args]
#   Each extra argument goes to the npm script after `--`: design:gallery --update-snapshots.
#   One run at a time: a second run stops with a message. With --wait it waits for the first to end.
#   design:shots, design:gallery, design:check and map:texture run on linux/amd64, as the CI runner does. e2e and design:export run on the platform of the host.
#   e2e starts the Postgres of scripts/ci-postgres.sh and removes it when the launcher ends.
#
# CI is still the proof: the workflows decide what passes. If Docker does not answer, see docs/infrastructure.md#local-container.
set -euo pipefail

IMAGE="$(sed -n 's/^FROM //p' "$(dirname "$0")/../docker/playwright/Dockerfile")"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# The path of the CI checkout: each path that a command writes is then the same as in CI.
WORK=/__w/kinscape/kinscape
POSTGRES=ks-ci-postgres
CERTS=/tmp/ci-postgres

wait=0

if [[ "${1:-}" == --wait ]]; then
  wait=1
  shift
fi

script="${1:-}"

case "$script" in
  design:export | design:shots | design:gallery | design:check | map:texture | e2e) shift ;;
  *)
    echo "Usage: $0 [--wait] design:export|design:shots|design:gallery|design:check|map:texture|e2e [args]" >&2
    exit 1
    ;;
esac

# Every step below needs the daemon, and the error of `docker run` without it is hard to read.
if ! docker_error="$(docker info 2>&1 >/dev/null)"; then
  echo 'Docker did not answer. It said:' >&2
  echo "$docker_error" >&2
  echo 'Start Docker Desktop. For a Claude Code session, see docs/infrastructure.md#local-container.' >&2
  exit 1
fi

# Two runs would share the volumes, and two e2e runs would share Postgres and its port. The lock is
# a symlink to the PID of the launcher. One `ln -s` makes it and holds the PID, so no launcher reads
# an empty PID. A lock that names a PID which is gone is a leftover of a run that was killed.
LOCK="${TMPDIR:-/tmp}/ks-ci-container.lock"
active="Another run of the launcher is active. Wait for it, use --wait, or remove $LOCK."
holder=

# Two launchers can see the same dead PID. Only one at a time may replace the lock. It holds a guard,
# a symlink to its PID, so the other launcher never removes the new lock.
GUARD="$LOCK.takeover"

# Returns 1 while another launcher holds the lock or replaces it, and sets `holder` to its PID.
acquire() {
  local stale

  ln -s "$$" "$LOCK" 2>/dev/null && return 0

  holder="$(readlink "$LOCK" 2>/dev/null || true)"

  if kill -0 "$holder" 2>/dev/null; then
    return 1
  fi

  stale="$holder"

  if ! ln -s "$$" "$GUARD" 2>/dev/null; then
    holder="$(readlink "$GUARD" 2>/dev/null || true)"

    # The launcher that made the guard was killed.
    if ! kill -0 "$holder" 2>/dev/null; then
      rm -f "$GUARD"
      acquire
      return
    fi

    return 1
  fi

  # The lock may have changed since the first read.
  if [[ "$(readlink "$LOCK" 2>/dev/null || true)" == "$stale" ]]; then
    rm -f "$LOCK"
  fi

  if ln -s "$$" "$LOCK" 2>/dev/null; then
    rm -f "$GUARD"
    return 0
  fi

  rm -f "$GUARD"
  holder="$(readlink "$LOCK" 2>/dev/null || true)"

  return 1
}

announced=0

while ! acquire; do
  if ((!wait)); then
    echo "$active${holder:+ (PID $holder)}" >&2
    exit 1
  fi

  if ((!announced)); then
    echo "Waiting for the launcher run of PID $holder to end. Press Ctrl-C to stop." >&2
    announced=1
  fi

  sleep "${KS_LOCK_POLL:-5}"
done

# The trap also runs after a failed start or a failed test.
cleanup() {
  rm -f "$LOCK"

  if [[ "$script" == e2e ]]; then
    docker rm --force "$POSTGRES" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

case "$(uname -m)" in
  aarch64 | arm64) host=arm64 ;;
  *) host=amd64 ;;
esac

# e2e compares no pixels. design:export writes the same bytes on arm64 and amd64
# (plans/chores/C1684-ci-canvas-copy.md). So only these two leave the amd64 platform.
if [[ "$script" == e2e || "$script" == design:export ]]; then
  arch="$host"
else
  arch=amd64
fi

# node_modules holds native binaries, so each platform has its own volumes.
modules="ks-ci-node-modules-$arch"
next="ks-ci-next-$arch"
node="ks-ci-node-$arch"
cache=ks-ci-npm-cache

# Docker makes a new volume as root, and npm ci runs as user 1001. The platform is the one of the
# main run: a digest holds one platform at a time, so another platform would pull the image twice.
docker run --rm --user 0 --platform "linux/$arch" \
  --volume "$modules:/v/modules" --volume "$next:/v/next" \
  --volume "$node:/v/node" --volume "$cache:/v/cache" \
  --entrypoint chown "$IMAGE" 1001:1001 /v/modules /v/next /v/node /v/cache

flags=(
  # --init makes an init process PID 1, so Ctrl-C reaches npm, next and Playwright too.
  --rm --init --user 1001 --platform "linux/$arch"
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
  # The certificate names localhost, so the container shares the network of Postgres. In a shell
  # that has GITHUB_ENV, ci-postgres.sh writes its variables there and prints none.
  vars="$(env -u GITHUB_ENV "$(dirname "$0")/ci-postgres.sh" e2e)"

  while IFS= read -r line; do
    flags+=(--env "$line")
  done <<<"$vars"

  flags+=(
    --network "container:$POSTGRES" --volume "$CERTS:$CERTS:ro"
    --env E2E_SPLIT=1 --env KINSCAPE_MEMORY_SIGN_IN=1
  )
fi

# Keep the status: the trap removes the lock and Postgres, and the launcher exits with the status of
# the container. The repo is mounted, so the container has the steps in scripts/ci-container-inside.sh.
status=0
docker run "${flags[@]}" "$IMAGE" bash scripts/ci-container-inside.sh "$script" "$@" || status=$?

exit "$status"
