# server — insights

Dated findings about `server` discovered while working on it (entry: Date · Finding · Evidence · Status verified/unverified).

## What Works

## What Doesn't Work

## Codebase Patterns

### 2026-12-14 · `GET /repos/:id/pulls` now returns per-severity totals (`findings_by_severity`)
- **Finding:** the list route used to say the per-severity breakdown was "intentionally not surfaced"; that was reversed for the PR-list Findings column. After the score/cost queries it runs ONE grouped query (`findings` inner-join `reviews`, `WHERE reviews.pr_id IN (...) AND reviews.kind = 'review'`, `GROUP BY pr_id, severity`) and returns `{CRITICAL, WARNING, SUGGESTION}` summed over ALL review runs, dismissed included; the `summary` kind is excluded. `null` when the PR has no `kind='review'` review (reuses `latestReviewByPr`), zeros when reviewed with no findings. Note `score` is still the LATEST review only, so score and totals can disagree. The field is part of `PrMeta`, so it must be edited in `server/src/vendor/shared/contracts/platform.ts` AND `client/src/vendor/shared/contracts/platform.ts` together.
- **Evidence:** `server/src/modules/pulls/routes.ts` (`findingsByPr`, `.innerJoin(t.reviews, …)`, `findings_by_severity: review ? … : null`); `test/integration.it.test.ts` "findings_by_severity: null → zeros → summed over ALL review runs".
- **Status:** verified (integration test against a real Postgres via Testcontainers)

## Tool & Library Notes

### 2026-12-14 · Testcontainers needs `DOCKER_HOST` set to the Colima socket on this machine
- **Finding:** `pnpm vitest run test/integration.it.test.ts` fails with "Could not find a working container runtime strategy" even though `docker info` works, because Docker runs under Colima and there is no `/var/run/docker.sock` or `~/.docker/run/docker.sock`. Run with `DOCKER_HOST="$(docker context inspect --format '{{.Endpoints.docker.Host}}')" TESTCONTAINERS_RYUK_DISABLED=true pnpm vitest run test/integration.it.test.ts` (resolved to `unix:///Users/<user>/.colima/default/docker.sock`; the full file takes ~65s). Without it the whole `Testcontainers: DB-backed routes` describe errors in `beforeAll`.
- **Evidence:** `test/helpers/pg.ts:36` (`startPg` → `PostgreSqlContainer.start`); command above: 8/8 tests passed with the env var, 1 failed suite without it.
- **Status:** verified

### 2026-12-14 · Seeded PR #482 already has a review — use a dedicated PR for "never reviewed" cases
- **Finding:** `seed()` creates a review (1 CRITICAL + 1 WARNING) for the mock PR #482, so a route test asserting "no review yet" (`findings_by_severity === null`) on the PR returned by `MockGitHubClient` fails. Insert a separate `t.pullRequests` row (e.g. number 9001) in the test; `GET /repos/:id/pulls` lists every persisted PR of the repo, not only the ones the mock GitHub returns.
- **Evidence:** failing first run of the new test (received `{CRITICAL: 1, SUGGESTION: 0, WARNING: 1}` where `null` was expected); fixed test inserts PR 9001 in `test/integration.it.test.ts`.
- **Status:** verified

## Recurring Errors & Fixes

## Session Notes

### 2026-12-14 · PR-list Findings column (server side)
- Added `findings_by_severity` to `PrMeta` (both `vendor/shared` copies) and to `GET /repos/:id/pulls`; no schema change, no migration, no new endpoint. `pnpm typecheck`, the unit lane (`--exclude '**/*.it.test.ts'`) and the integration test file pass.

## Open Questions
