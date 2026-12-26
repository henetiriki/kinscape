# Plan: B1704: Pin details take seconds to load

- **Bug:** #1704
- **Requirement IDs:** [PIN-02](../../docs/requirements.md#pin-02)
- **Status:** approved

## Approach

A Pin popup opens fast, but its details take a few seconds to load. `GET /data/pins/[id]` runs its database reads in sequence. The Vercel functions run in the default region `iad1` (US East). Supabase is in `eu-west-1` (Ireland). Each read crosses the Atlantic, at about 80–100 ms.

A Pin with its own Place costs 13 sequential reads:

| Step                             | Reads                   |
| -------------------------------- | ----------------------- |
| `currentSession()` in the route  | 2 (`find`, `renew`)     |
| `openTree` → `sessionOf`         | 2 (`find`, `renew`)     |
| `openTree` → `findTrees`         | 1                       |
| `findPin`                        | 2 (`reaches`, `select`) |
| `findPerson`                     | 2                       |
| `findPlace`                      | 2                       |
| `findPlaceNames`                 | 2                       |
| `listPersonPins` (inferred only) | 2                       |

That is 1.2–1.4 s before a cold connection adds its TLS handshake.

1. **Put the functions next to the database.** Add `"regions": ["dub1"]` to `vercel.json`. Dublin is the Vercel region in AWS `eu-west-1`, so each read takes a few ms. The Pro plan allows more regions, but each request reads the database, so one region next to it is fastest. The key is code, so a PR shows a change of it.
2. **Read the session once on a found Pin.** The route runs `readDetails` first. Only when the result is `not-found` does it call `currentSession()`, to choose 401 or 404. The answers stay the same. A found Pin saves 2 reads. A 404 pays 2 more reads.
3. **Run the independent reads in parallel.** After `findPin`, `persons.get` and the Place chain run in `Promise.all`. In the Place chain, `places.get` and `places.getNames` run in `Promise.all` after `placeIdOf`. The sequence then has 7 steps, not 13.

`reaches` and the second session check in `openTree` stay. They are the access check of NFR-10 and the Tree-data pattern.

## Decisions

**D1 · How much of the route to change** · Decides: Tech lead

The region fix alone takes the 13 reads from about 1.2 s to about 30 ms.

- ~~**A.** Region only: `vercel.json` and `docs/infrastructure.md`. Cost: one line of code and one doc row.~~
- **B.** Region, plus approach steps 2 and 3 in `app/data/pins/[id]/route.ts`, with two new route tests. Cost: about 40 changed lines.
- **Other:** your own.

Recommended: B, because it halves the round trips, which also shortens each cold start and each slow pooler connection. A is cheaper and loses about 15 ms per open on a warm function.

**Answer: B** (tech lead)

## Alternatives considered

- Set the region in the Vercel dashboard. Rejected: no review sees it, and the doc drifts from it.
- Two or more regions. Rejected: a function far from `eu-west-1` pays the Atlantic again on each read.
- One joined SQL query for the Pin, Person and Place. Rejected: it needs a new `TreeStore` method and adapter work for a gain of a few ms after the region fix.
- Prefetch on hover. Rejected: it adds requests per hover, and the region fix removes the delay that it hides.

## Files that change

| File                                      | Origin  | New / changed | What                                                                                                                                         |
| ----------------------------------------- | ------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `vercel.json`                             | planned | changed       | Add `"regions": ["dub1"]`                                                                                                                    |
| `docs/infrastructure.md`                  | planned | changed       | Add a "Function region" row to the Vercel table: `dub1`, from `vercel.json`, and why. Change "Hobby plan" to "Pro plan" in the "Project" row |
| `app/data/pins/[id]/route.ts`             | planned | changed       | `Promise.all` for the independent reads                                                                                                      |
| `app/__tests__/pin-details-route.test.ts` | planned | changed       | The Place read starts while the Person read is open                                                                                          |

## Order of work

1. Commit this plan as `plan(B1704): approved by @<tech-lead>`.
2. Add `regions` to `vercel.json` and the row to `docs/infrastructure.md`. Commit.
3. Add the two route tests. Run them and see them fail on the behaviour: `find` is called 2 times, and the Place read waits for the Person read.
4. Change the route. Run `pin-details-route.test.ts` until it passes. Commit.
5. Run the checks of `build-local`. Push. Open the PR as `B.1704: Pin details take seconds to load`.
6. On the preview, time `/data/pins/<id>` in the DevTools Network tab. Compare it with production.

## Risks

- **Every function moves to `dub1`.** This includes the Photon lookup and Supabase Auth. Photon is in Germany and Auth is in `eu-west-1`, so both get closer. A browser in South Africa reaches Dublin faster than US East.
- **Parallel reads open more pool connections on a cold start.** The transaction pooler allows many clients. The pool has the `pg` default cap of 10.
- **Fluid compute off.** Each cold start then opens a new TLS connection. The preview time shows it. If it is off, file a Chore to turn it on.

## Proof

| Acceptance check                                               | Proven by                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| The Pin details load in under one second after the popup opens | Preview check: the `/data/pins/<id>` time in the Network tab, on a warm and a cold function |
| The functions run in `dub1`                                    | Preview check: the region of the function in the Vercel deployment logs                     |
| The Person and Place reads run together                        | New test in `pin-details-route.test.ts`                                                     |
| No session still gets 401; another Tree's Pin still gets 404   | `noSessionCase`, `sameNotFoundCase`, `noTreeCase` in `pin-details-route.test.ts`            |

## Out of scope

- The other `/data/*` routes. They have the same duplicate session check. Change them in a Chore, after this one shows the gain.
- A single-query session check (`find` and `renew` in one `update … returning`).

## Deviations

- `docs/infrastructure.md` has no "Function region" row. The region sits in the "Project" row, and two other lines are shorter, to stay inside the word budget.
- Approach step 2 is dropped, and so is its test. The gate rule (`SESSION_CHECK` in `scripts/safety.mts`) needs a `currentSession()` call in the route file, and `answerOf` gives 401 for a failed read. A late call would change no answer. The tech lead chose to keep `currentSession()` first. A found Pin reads the session twice.
