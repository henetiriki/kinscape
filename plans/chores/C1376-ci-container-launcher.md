# Plan: C1376: run the design commands and e2e in the CI Playwright image locally

- **Spec:** #1376
- **Requirement IDs:** [NFR-01](../../docs/requirements.md#nfr-01) (the `@perf` tests)
- **Status:** approved

## Approach

Add one Bash launcher, `scripts/ci-container.sh <npm script> [args]`.

1. Accept only `design:export`, `design:shots`, `design:gallery`, `design:check` and `e2e`. For any other script, print the usage. Then exit 1. Pass each extra argument after `--`, so `design:gallery --update-snapshots` works.
2. Read the image with `sed -n 's/^FROM //p' "$(dirname "$0")/../docker/playwright/Dockerfile"`. The launcher names no image.
3. Pick the platform. A design command uses `linux/amd64`. `e2e` uses the platform of D2.
4. Mount the repo at `/__w/kinscape/kinscape`, the path of the CI checkout. Each path that a command writes is then the same as in CI.
5. Mount four named volumes. Each name ends in the platform, because `node_modules` holds native binaries:
   - `ks-ci-node-modules-<arch>` at `node_modules`;
   - `ks-ci-next-<arch>` at `.next`;
   - `ks-ci-node-<arch>` for the Node install;
   - `ks-ci-npm-cache` at `/tmp/npm-cache`.
6. Give each volume to user 1001 with one `docker run --rm --user 0 --platform … chown 1001:1001`, on the platform of step 3. Docker makes a new volume as root, and `npm ci` runs as user 1001.
7. Mount an empty read-only file over each host `.env` and `.env*.local` that exists. Next.js and `db:migrate` read these files, and CI has none.
8. Run the container with `--rm`, `--init` (so Ctrl-C reaches each process), `--user 1001`, `--platform` and these variables:
   - `npm_config_cache=/tmp/npm-cache`;
   - `HOME=/tmp/home`, because user 1001 has no home in the image;
   - `CI=1`, so Playwright takes the CI limits of `scripts/playwright-failures.mts` and starts its own servers.
9. In the container, run `scripts/ci-container-inside.sh <script> [args]`. It does these steps:
   1. Read the major version from `.nvmrc`. Read the newest version of that major from `SHASUMS256.txt` at `nodejs.org/dist/latest-v<major>.x/`. If the Node volume lacks it, download the tarball, check its SHA-256 and extract it to a temp folder. Then move the folder into place, point `current` at it and remove older versions. If nodejs.org is not reachable, use the installed Node.
   2. Put `current/bin` first on `PATH`. Run `npm ci`. Do not run `npm run e2e:install`: the image has the browser, so `pinnedImage` of `lib/design/cards.mts` is true.
   3. For `e2e`, run `npm run db:migrate` and `node scripts/seed-ci.mts`.
   4. Run `npm run <script> -- <args>`.
10. For `e2e`, do these steps first:
    1. Add `docker rm --force ks-ci-postgres` to the trap of step 12. The trap then also runs after a failed start or a failed test.
    2. Run `env -u GITHUB_ENV scripts/ci-postgres.sh e2e`. In a shell that has `GITHUB_ENV`, the script writes there and prints nothing. Read its three `KEY=value` lines and pass each as `--env`.
    3. Give the container `--network container:ks-ci-postgres` (D1) and mount `/tmp/ci-postgres` read-only at the same path.
    4. Give the container `E2E_SPLIT=1` and `KINSCAPE_MEMORY_SIGN_IN=1`.
11. Exit with the status of the container.
12. Before the first `docker run`, take the lock `${TMPDIR:-/tmp}/ks-ci-container.lock`: a symlink to the PID of the launcher. One `ln -s` makes it, so no launcher reads an empty PID. Two runs would share the volumes. If a live launcher holds the lock, print that. Then exit 1. Take over the lock of a dead PID. One trap on `EXIT`, `INT` and `TERM` removes the lock.

The launcher is a reader of the existing pattern _CI images are Dockerfiles_, as `scripts/ci-postgres.sh` is. It adds no pattern row. `playwright-image.test.ts` gets a test that the launcher reads the `FROM` line.

**How a local `e2e` differs from the CI `e2e` job.**

| Part              | CI `e2e` job                                                    | Launcher `e2e`                                         |
| ----------------- | --------------------------------------------------------------- | ------------------------------------------------------ |
| Machine           | `ubuntu-latest` runner, amd64, 4 cores                          | The Docker Desktop VM: its cores, and arm64 under D2 A |
| Browser and fonts | `npm run e2e:install` Chromium, the runner's packages           | The Chromium and fonts of the image                    |
| Postgres          | Published port `127.0.0.1:5432` on the runner                   | The network of the Postgres container (D1)             |
| Same              | `CI`, `E2E_SPLIT=1`, `KINSCAPE_MEMORY_SIGN_IN=1`, seed, migrate | The same                                               |

## Decisions

**D1 · How the container reaches Postgres** · Decides: Tech lead

The URL of `scripts/ci-postgres.sh` names `localhost:5432`. The certificate names only `localhost`, and the app checks it with `verify-full`. How does the container reach it?

- **A.** Run the container with `--network container:ks-ci-postgres`. Its `localhost` is then the Postgres container. `scripts/ci-postgres.sh` does not change.
- **B.** Run the container with `--network host`. On Docker Desktop this needs the host-network setting (4.34 or later), and `localhost` is the VM, not the Mac. Not checked: needs a dry run.
- **C.** Change `scripts/ci-postgres.sh` to make a Docker network and add a `localhost` name to the certificate for the container. This changes a file that the Constraints protect, and the CI `test` and `e2e` jobs.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The platform of `e2e`** · Decides: Tech lead

The `e2e` run compares no pixels. Which platform does it use on Apple Silicon?

- **A.** The host's platform: native `linux/arm64` on Apple Silicon. It is faster, and the `@perf` times are near those of the host. It needs a second `node_modules` volume. It needs an arm64 manifest in the pinned digest. Not checked: the run denied `curl` to `mcr.microsoft.com`. The build checks it with `docker manifest inspect --verbose <image>` and takes B if arm64 is absent.
- **B.** `linux/amd64`, as the design commands use. One set of volumes serves all commands. Emulation makes the run slower, and the `@perf` tests can fail.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The `@perf` tests in the launcher `e2e`** · Decides: Tech lead

Two tests carry `@perf` (`e2e/date-dock.spec.ts`, `e2e/pins.spec.ts`). They allow 2500 ms (NFR-01). Does the launcher run them?

- **A.** Run them, as CI does. A user can skip them with `scripts/ci-container.sh e2e --grep-invert @perf`. A failure under emulation shows as a failure.
- **B.** Skip them by default with `--grep-invert @perf`. The done check "`e2e` passes" then covers fewer tests than CI.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A `docker compose` file: it names the image a second time, which `playwright-image.test.ts` rejects.
- The Node of the image: the issue asks for the `.nvmrc` version, as `setup-node` installs it in CI.
- A Node script in place of Bash: the host then needs Node and `node_modules` before the launcher runs. Bash needs only Docker.

## Files that change

| File                                            | New / changed | What                                                                                                                                                                |
| ----------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/ci-container.sh`                       | New           | The launcher                                                                                                                                                        |
| `scripts/ci-container-inside.sh`                | New           | The steps in the container                                                                                                                                          |
| `scripts/__tests__/ci-container.test.ts`        | New           | Runs a copy of the launcher in a temp tree with fake `docker` and fake `ci-postgres.sh`, through `runScript`                                                        |
| `scripts/__tests__/ci-container-inside.test.ts` | New           | Runs a copy of the inside script with fake `npm`, `node`, `curl`, `tar` and `sha256sum`                                                                             |
| `scripts/__tests__/playwright-image.test.ts`    | Changed       | Adds: the launcher reads the `FROM` line                                                                                                                            |
| `design/CANVAS.md`                              | Changed       | The "proof" paragraph of step 7: name the launcher; the workflow stays the proof                                                                                    |
| `.github/workflows/design-agent-shots.yml`      | Changed       | Hand-back. The header comment: replace "Nobody exports or renders … locally" with the launcher and "the workflow is the proof"                                      |
| `docs/infrastructure.md`                        | Changed       | Rows `E2E_SPLIT`, `KINSCAPE_MEMORY_SIGN_IN`, `KINSCAPE_DATABASE_CA_FILE`: add the launcher `e2e`. New section _Local container_: the sandbox setting and the limits |
| `AGENTS.md`                                     | Changed       | Hand-back. _Commands_: one line for the launcher                                                                                                                    |
| `.claude/rules/topics/tests.md`                 | Changed       | Hand-back. _Checks per run_: use the launcher for `e2e`, `design:export` and `design:gallery`. Leave `design:shots` and `design:check` to CI                        |
| `scripts/word-count.mts`                        | Changed       | Raises the budget of `docs/infrastructure.md` from 1060 to 1160 words                                                                                               |
| `scripts/__tests__/word-count.test.ts`          | Changed       | The same budget                                                                                                                                                     |

The test copies the launcher, so it never runs the real `scripts/ci-postgres.sh`. That script deletes `/tmp/ci-postgres`, which the CI `test` job uses while `npm test` runs.

## Order of work

1. Write `ci-container.test.ts` and `ci-container-inside.test.ts`. See each fail on the missing behaviour.
2. Write `scripts/ci-container.sh` and `scripts/ci-container-inside.sh`. Make the tests pass.
3. Add the test to `playwright-image.test.ts`.
4. Edit `design/CANVAS.md`, `docs/infrastructure.md`, `AGENTS.md` and `tests.md`. Raise the budget in `word-count.mts` and its test.
5. Leave the `design-agent-shots.yml` row for the tech lead (hand-back rule). The CI build adds `hand-back`.
6. The tech lead runs the done checks on an Apple Silicon Mac in a terminal: the CI sandbox cannot reach Docker.

## Risks

- **Emulated build time.** Under amd64 emulation, a cold `next build` for `design:check` can pass the 180 s `webServer` timeout of `playwright.config.ts`. The `.next` volume keeps the build cache for later runs. Turn on "Use Rosetta for x86/amd64 emulation" in Docker Desktop.
- **Pixels under emulation.** If `design:gallery` changes a card image on Apple Silicon, the build reports the file and the difference in `## Deviations`.
- **A Linux host.** Files that the container writes in the repo belong to user 1001. Docker Desktop on macOS maps them to the host user. The launcher targets Docker Desktop.
- **Port 5432.** `scripts/ci-postgres.sh` fails if the host already uses `127.0.0.1:5432`. The launcher prints its error.

## Proof

| Acceptance check                                                                           | Proven by                                                                              |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `design:gallery` leaves `design/cards/*.png` unchanged                                     | Tech lead run on Apple Silicon, then `git status`                                      |
| `design:export` leaves `design/source/*.html` unchanged; for `design:shots` see Deviations | Tech lead run, then `git status`                                                       |
| `design:check` passes                                                                      | Tech lead run                                                                          |
| `e2e` passes against the Postgres of `scripts/ci-postgres.sh`                              | Tech lead run                                                                          |
| The launcher removes the Postgres container, also on failure                               | `ci-container.test.ts`: fake `docker run` exits 1, log has `rm --force ks-ci-postgres` |
| The launcher has a test; coverage stays 100%                                               | `ci-container.test.ts`; `npm test`                                                     |
| The checks pass                                                                            | CI                                                                                     |
| The docs name the launcher and CI as the proof                                             | Diff of `design/CANVAS.md` and `design-agent-shots.yml`                                |

## Out of scope

- Any change to the CI `e2e`, `design` or `gallery` jobs.
- `npm test` against Postgres in the image.

## Deviations

- The launcher checks `docker info` first. If the daemon is down, it prints "Docker is not running" and exits 1.
- The tech lead's `docker manifest inspect --verbose` found `amd64` and `arm64` in the pinned digest, so D2 A holds.
- The steps in the container moved to `scripts/ci-container-inside.sh`, so a test can run them.
- The review listed three unlikely cases. The tech lead chose to build all three: `env -u GITHUB_ENV` on the Postgres call, a lock against two runs, and a Node install that moves a whole folder into place. The Node check also runs on each run now.
- Big: the done check "`design:shots` leaves `design/*.jpg` unchanged" fails on an Apple Silicon Mac under amd64 emulation. The first run rewrote 17 of 88 JPGs. The second run showed 15 of them unchanged from the first run, and 4 that change between runs: `map-loading`, `person-new`, `person-save-failed` and `pin-form-saving`. `design:export` and `design:gallery` leave their files unchanged. The workflow renders the JPGs.
- Big: `design:check` on an Apple Silicon Mac passes 130 tests and fails 11 (5.3 minutes). Every snapshot comparison matches. The 11 are `large-text.spec.ts` at 392 px, on the `people-*`, `person-*` and `relationship` screens: `main` overflows by 6, 149 or 274 px. The CI `design` job passes on the same commit. The cause is open: amd64 emulation, or another difference in the launcher's environment.
