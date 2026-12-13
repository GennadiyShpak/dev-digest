# client — insights

Dated findings about `client` discovered while working on it (entry: Date · Finding · Evidence · Status verified/unverified).

## What Works

## What Doesn't Work

### 2026-12-13 · Count and label in separate spans read as "0Suggestion"
- **Finding:** in `FindingsPanel`'s severity counter, rendering the number and the label as two sibling `<span>`s (spaced only by flex `gap`) leaves no whitespace in the DOM text, so `textContent` and screen readers get "0Suggestion". Render one i18n string instead: `t("panel.severityCount", { count, label })` with `"{count} {label}"` in `messages/en/prReview.json`. The same applies to the `·` separators, which are spaced visually with `gap`: tests must normalize around them (`norm()` in the test).
- **Evidence:** `FindingsPanel.tsx` counter button (`t("panel.severityCount", …)`); `FindingsPanel.test.tsx` `norm()` helper; the test failed with `'0Suggestion'` before the fix and passes after.
- **Status:** verified

## Codebase Patterns

### 2026-12-13 · Accept/dismiss never remove a finding from the list
- **Finding:** accepting or dismissing only sets `accepted_at` / `dismissed_at` (and clears the other). `GET /pulls/:id/reviews` returns every finding with no filter on either timestamp, and `FindingCard` only mutes the card and adds a tag. Counts derived during render from the `findings` prop (as in `countBySeverity`) stay consistent after `useFindingAction` invalidates `["reviews", prId]`; no local copy or optimistic update is needed. Counts change only when the data changes (run deleted, re-run). The accordion header's `blockers` (`ReviewRunAccordion.tsx`) is different: it excludes dismissed CRITICALs, so it will not equal a panel count.
- **Evidence:** `server/src/modules/reviews/repository/review.repo.ts:126` and `:139` (the two UPDATEs), `reviewsForPull()` at `:58`; `client/src/lib/hooks/reviews.ts` `useFindingAction` `onSuccess`; `FindingCard.tsx` `accepted` / `dismissed` flags.
- **Status:** unverified (read from code, not exercised in a running app)

### 2026-12-13 · Overlays inside `ReviewRunAccordion` must be portalled with `position: fixed`
- **Finding:** the accordion root has `overflow: hidden`, so an absolutely positioned popover/dropdown rendered inside it is clipped at the card edge. `@devdigest/ui` has no popover/portal primitive (`Dropdown` is in-flow; `Modal`/`Drawer` are full-screen `fixed`). `FindingsPopover` therefore uses `createPortal(…, document.body)` + `position: fixed`, with coordinates from `computePosition()` (flips above when little room below, clamps to the viewport). Reuse it instead of building another overlay.
- **Evidence:** `ReviewRunAccordion.tsx:69` (`overflow: "hidden"`), `ReviewRunAccordion/_components/FindingsPopover/FindingsPopover.tsx` (`createPortal`), `…/FindingsPopover/helpers.ts` `computePosition()`.
- **Status:** unverified (reasoned from the CSS rule; clipping and flipping were not checked in a browser)

### 2026-12-13 · Interactive children of the accordion header must stop BOTH click and keydown
- **Finding:** the header is a `div role="button"` that toggles on `onClick` and on `Enter`/`Space` in `onKeyDown`. A nested `<button>` (the findings popover trigger, the delete button) must call `stopPropagation()` in `onClick` AND `onKeyDown`; stopping only the click still collapses the accordion when the trigger is activated from the keyboard.
- **Evidence:** `ReviewRunAccordion.tsx:74-77` (parent handlers), `FindingsPopover.tsx:77` and `:80` (both stops); test "does not toggle the accordion on keyboard activation of the trigger" in `ReviewRunAccordion.test.tsx`.
- **Status:** verified

### 2026-12-13 · Timeline severity badges come from `reviews`, not from `RunSummary`
- **Finding:** supersedes the path in "Overlays inside `ReviewRunAccordion`…": `FindingsPopover` now lives at `_components/FindingsPopover/` (shared by `ReviewRunAccordion` and `RunHistory`). `RunSummary` (`GET /pulls/:id/runs`) carries only `findings_count` and `blockers`, no per-severity split, so the Timeline gets badges by joining on `run_id` with the already-loaded `ReviewRecord[]` (`FindingsTab` builds `findingsByRun` and passes it to `RunHistory`); no server or contract change. A settled run with no matching review (e.g. a seeded run whose review has a different or null `run_id`) keeps the old `N finding(s)` text as fallback. `showZero` renders all three levels (zero muted) and a static, non-clickable row for runs with 0 findings.
- **Evidence:** `RunHistory.tsx` (`findingsByRun`, fallback branch), `FindingsTab.tsx` `findingsByRun` memo, `vendor/shared/contracts/trace.ts:94-113` (`RunSummary` fields), `RunHistory.test.tsx` "severity badges" tests.
- **Status:** verified for the join/fallback logic by unit tests; unverified in a browser (whether the seeded "Agent seed/seed" run matches a review `run_id` was not checked)

### 2026-12-13 · Timeline badges: only severities that exist; `0 finding(s)` text kept
- **Finding:** supersedes the `showZero` part of "Timeline severity badges come from `reviews`…": `showZero`, the static zero-badge row and the `accordion.noFindings` key were removed. In `RunHistory` a run with findings shows badges only for severities with count > 0 (no `Suggestion` badge when there are none); a run with 0 findings (or no matching review) keeps the plain `N finding(s)` text. The check is `findingsByRun?.[run_id]?.length`, so an empty array falls through to the text.
- **Evidence:** `RunHistory.tsx` (`findingsByRun?.[r.run_id]?.length ? <FindingsPopover/> : t("runStatus.findings")`), `RunHistory.test.tsx` "keeps the '0 finding(s)' text…" and "…only the severities that exist".
- **Status:** verified (unit tests); not checked in a browser

### 2026-12-14 · PR-list "Findings" column: server totals over ALL runs, rendered by shared `SeverityBadges`
- **Finding:** the PR list (`PRRow`) cannot derive severities client-side without N+1 requests, so it reads `PrMeta.findings_by_severity` from `GET /repos/:id/pulls` (server sums over every `kind='review'` run, dismissed included; `null` = never reviewed, zeros = reviewed/clean). `PRRow` shows `—` for `null` AND for an all-zero object, otherwise `<SeverityBadges counts>` (only severities > 0). `SeverityBadges` lives in `src/components/SeverityBadges/` (presentational, takes counts) and is also used inside `FindingsPopover`'s trigger; it replaces the per-file badge markup (supersedes the badge details in the two Timeline entries above). Caveat: the neighbouring `score` ring is the LATEST run while the badges are ALL runs, so they can disagree (e.g. score 100 next to old findings) — the cell has a `title` ("Total across all review runs") for that reason. `SeverityBadges` keeps its own `LEVELS` order; `FindingsPanel/constants.ts` `COUNTED_SEVERITIES` has the same three values — change both if the order ever changes.
- **Evidence:** `src/components/SeverityBadges/SeverityBadges.tsx` (`LEVELS`), `PRRow.tsx` (`hasFindings`, `data-testid="pr-findings"`), `pulls/constants.ts` `GRID` (8 columns) and `COLUMN_KEYS`, `PRRow.test.tsx` "findings cell" tests, `server/src/modules/pulls/routes.ts` `findings_by_severity`.
- **Status:** verified by unit tests; column width and narrow-screen behaviour not checked in a browser

### 2026-12-14 · React events from a portalled popover bubble to the host row — stop them on the dialog
- **Finding:** `createPortal` moves the DOM, not the React tree: a click inside `FindingsPopover`'s dialog still bubbles (React-wise) to the component that rendered it. In the accordion header that collapsed the run when you clicked a finding row; in `PRRow` it would navigate to the PR. Stopping only the TRIGGER's click/keydown (previous entry "Interactive children…") is not enough — the dialog root needs `onClick` and `onKeyDown` `stopPropagation()` too. Any new portalled overlay inside a clickable row needs the same.
- **Evidence:** `FindingsPopover.tsx` dialog `onClick`/`onKeyDown` (line ~125); removing them made both "does not collapse the accordion when clicking inside the popover" (`ReviewRunAccordion.test.tsx`) and "clicking inside the popover does not navigate" (`PRRow.test.tsx`) fail, restoring them made 89/89 pass.
- **Status:** verified

### 2026-12-14 · PR-list popover loads its findings lazily via `usePrReviews`
- **Finding:** the PR list response carries only `findings_by_severity` counts, so the popover list in `PRRow` comes from `usePrReviews(prId)` (`GET /pulls/:id/reviews`, query key `["reviews", prId]`, shared with the PR detail page), enabled only after the popover is first opened (`usePrReviews(requested ? prId : null)` driven by `FindingsPopover`'s `onOpenChange`). Findings are the union of all runs with `kind === "review"` — `summary` reviews must be filtered out client-side to match the server totals. `FindingsPopover` takes `counts` (trigger badges) separately from `findings` (list) plus `loading`/`failed`/`title`. Any test rendering `PRRow` must mock `@/lib/hooks/reviews` (no QueryClientProvider in `PRRow.test.tsx`).
- **Evidence:** `PRRow.tsx` `FindingsCell`; `FindingsPopover.tsx` props (`counts`, `loading`, `failed`, `onOpenChange`); `PRRow.test.tsx` "findings popover" tests (lazy call with `null` then `"p1"`, summary excluded).
- **Status:** verified by unit tests (hook mocked); the real request on open was not checked in a browser

## Tool & Library Notes

### 2026-12-13 · `@testing-library/user-event` is not installed — use `fireEvent`
- **Finding:** importing `@testing-library/user-event` fails both `pnpm typecheck` (TS2307) and `pnpm test` (Vite import-analysis). Only `@testing-library/react` and `jest-dom` are present. Write interaction tests with `fireEvent` from `@testing-library/react` (synchronous, no `await`), or add the dependency deliberately in a separate change.
- **Evidence:** `ls client/node_modules/@testing-library` → `jest-dom`, `react`; `FindingsPanel.test.tsx` imports `fireEvent`.
- **Status:** verified

### 2026-12-13 · jsdom: assert `style.border`, not `style.borderColor`, when the shorthand holds a `var()`
- **Finding:** a style set as `border: "1px solid var(--warn)"` is not decomposed by jsdom, so `element.style.borderColor` is `""` and the assertion fails. Assert `expect(el.style.border).toContain(SEV.WARNING.c)`. `style.color` and `style.background` with `var(...)` values compare fine with `toBe`.
- **Evidence:** `FindingsPanel.test.tsx` test "highlights the active level…" (`active.style.border`); `FindingsPanel/styles.ts` `counterBtn`.
- **Status:** verified

### 2026-12-13 · The "N findings · N blocker(s)" header text also appears in `VerdictBanner`
- **Finding:** with an open run, a regex `getByText(/4 findings · 1 blocker/)` matches both the accordion header and the `VerdictBanner`, and throws "multiple elements". Use the exact header string (`getByText("4 findings · 1 blocker")`, singular) or scope the query. The same applies to per-row text in a list (`file:line` repeats), where `getAllByText(...)` with a length check is the right query.
- **Evidence:** `ReviewRunAccordion.test.tsx` test "shows per-severity counts…" (failed with the regex, passes with the exact string); `ReviewRunAccordion.tsx` header span and `VerdictBanner` usage.
- **Status:** verified

## Recurring Errors & Fixes

## Session Notes

### 2026-12-13 · Severity counter row in FindingsPanel
- Added a per-run severity filter to `FindingsPanel` (client only, no server or contract change). Counts come from `countBySeverity(findings, hideLow)`: after the confidence filter, before the severity filter. `hideLow` defaults to `false`, so the counts initially add up to the header's "N findings". A selected severity is deliberately not auto-cleared when its count drops to 0; the existing empty state shows and a second click clears it.
- The React "borderColor vs borderLeftColor" warning in test output comes from the existing `FindingCard/styles.ts`, not from the counter buttons.
- Layout (wrapping at 320–768px) is not covered by tests; it needs a manual check in the browser.

### 2026-12-13 · Severity badges + findings popover in the accordion header
- Added `FindingsPopover` to `ReviewRunAccordion`'s header: CRITICAL/WARNING/SUGGESTION icon+count badges (zero levels hidden) that open, on click, a portalled list of every finding of the run in severity order. Counts reuse `countBySeverity(findings, false)` (dismissed included, no confidence filter, as on the panel); the existing `N findings · N blockers` header text and its `blockers` logic are untouched (e2e `04-pr-findings.flow.json` waits for "2 findings"). New strings are under `accordion.*` in `messages/en/prReview.json`. No server, contract or dependency changes.
- `engineering-insights` did not trigger by itself in this session; it was invoked manually on request.

### 2026-12-14 · Findings column in the PR list
- Added the `Findings` column (between Score and Status) with severity badges from a new server field `findings_by_severity` (contract mirrored in both `vendor/shared` copies; `server/` change in `pulls/routes.ts`). Totals are over all review runs, dismissed included; `—` when never reviewed or no findings; no popover (the whole row navigates to the PR). `engineering-insights` was invoked manually on request again; it did not trigger on its own.

### 2026-12-14 · Findings popover on the PR list
- The `Findings` column badges are now a click-to-open trigger (reusing `FindingsPopover`), listing every finding of the PR across all review runs, fetched on first open. Found and fixed a latent bug in the accordion popover along the way (portal click bubbling, see above). `engineering-insights` was again invoked manually.

## Open Questions

- PR-list column: `GRID` grew by 150px (now `1fr 132px 92px 60px 150px 118px 72px 78px`); fit on narrow viewports and the two themes were not checked in a browser.
- Popover placement (flip above near the bottom edge, clamping at 320px) and light/dark theme contrast are covered only by the pure `computePosition()` unit test, not by a browser check.
