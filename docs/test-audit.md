# Issue #95 · Unit test audit

Audited `chore/test-audit` at `9b9829a`, which matched local `main`. The audit covers the default Vitest selection and reviews relevant Playwright tests and SQL policies from source. Playwright and the opt-in database suites were outside the executed sample. The coverage and timing data came from the installed toolchain on macOS with Node 24.21.0, npm 11.19.0, and Vitest 5.1.2.

## Coverage

I used the existing V8 provider and thresholds with command-line overrides for the include patterns and output directory. `npx --no-install` used the installed Vitest, and `--no-cache` disabled its persistent cache. Coverage reports and runner logs went to a temporary directory. The expanded run passed the existing 80% lines and functions gates.

```sh
npx --no-install vitest run --no-cache --coverage \
  --coverage.include='app/**' --coverage.include='lib/**' \
  --coverage.include='components/**' --coverage.reportsDirectory="$audit_dir/coverage" \
  --coverage.reporter=text --coverage.reporter=json-summary --coverage.reporter=json
```

| Scope                     |               Statements |                 Branches |            Functions |                    Lines |
| ------------------------- | -----------------------: | -----------------------: | -------------------: | -----------------------: |
| **All three directories** | **81.95% (1,499/1,829)** | **77.54% (1,236/1,594)** | **87.76% (502/572)** | **83.92% (1,404/1,673)** |
| `app/`                    |                    74/83 |                    48/75 |                18/20 |                    73/80 |
| `lib/`                    |                  732/957 |                  580/795 |              201/235 |                  687/865 |
| `components/`             |                  693/789 |                  608/724 |              283/317 |                  644/728 |

The table lists all 81 tracked files in the three directories. It is sorted by line coverage, then by statement, branch, and function coverage and path. A dash indicates an empty denominator. Files with no executable lines are at the end. V8's JSON summary reports percentages to two decimal places.

| File                                            | Statements | Branches | Functions |   Lines |
| ----------------------------------------------- | ---------: | -------: | --------: | ------: |
| `lib/auth/rate-limit.ts`                        |      0.00% |    0.00% |     0.00% |   0.00% |
| `components/card-request-error.tsx`             |      0.00% |        — |     0.00% |   0.00% |
| `app/account/card-requests/error.tsx`           |      0.00% |        — |         — |   0.00% |
| `app/admin/card-requests/error.tsx`             |      0.00% |        — |         — |   0.00% |
| `lib/config/landing-categories.ts`              |      0.00% |        — |         — |   0.00% |
| `lib/auth/actions.ts`                           |      2.38% |    0.00% |     0.00% |   2.56% |
| `lib/bookmarks/actions.ts`                      |      3.84% |    0.00% |     0.00% |   4.16% |
| `lib/bookmarks/data.ts`                         |     17.39% |    0.00% |    33.33% |  22.22% |
| `lib/auth/server.ts`                            |     21.05% |    0.00% |    28.57% |  23.52% |
| `app/bookmarks/page.tsx`                        |     57.14% |   16.66% |    50.00% |  57.14% |
| `lib/account/actions.ts`                        |     61.45% |   61.42% |    29.41% |  67.46% |
| `components/survey-form.tsx`                    |     74.78% |   77.77% |    79.59% |  73.21% |
| `components/admin-card-requests.tsx`            |     77.04% |   73.43% |    94.11% |  77.19% |
| `components/account-dashboard.tsx`              |     82.60% |   73.33% |    86.00% |  83.49% |
| `app/results/page.tsx`                          |     84.61% |   52.38% |    50.00% |  84.61% |
| `lib/account/avatar.ts`                         |     85.71% |   85.71% |   100.00% |  85.71% |
| `components/survey/survey-review.tsx`           |     85.71% |        — |    75.00% |  85.71% |
| `components/saved-survey-section.tsx`           |     86.66% |   81.81% |   100.00% |  86.66% |
| `lib/auth/next-path.ts`                         |     87.50% |   88.88% |   100.00% |  87.50% |
| `components/comparison-cart.tsx`                |     89.47% |  100.00% |    90.90% |  87.50% |
| `components/results-explorer.tsx`               |     90.74% |   90.58% |    68.96% |  90.19% |
| `components/survey-answer-summary.tsx`          |     91.66% |   66.66% |    87.50% |  90.90% |
| `lib/card-requests/validation.ts`               |     91.89% |   91.56% |   100.00% |  91.30% |
| `lib/card-requests/actions.ts`                  |     91.48% |   77.08% |    60.00% |  91.48% |
| `components/account-roster.tsx`                 |     89.21% |   87.50% |    91.66% |  92.30% |
| `lib/storage/survey-storage.ts`                 |     79.41% |   72.72% |   100.00% |  92.85% |
| `components/card-request-form.tsx`              |     95.45% |   92.59% |   100.00% |  95.45% |
| `components/comparison-provider.tsx`            |     96.15% |   90.00% |   100.00% |  95.65% |
| `lib/account/rewards.ts`                        |     92.59% |   80.55% |   100.00% |  96.00% |
| `lib/config/survey.ts`                          |     96.51% |   94.11% |    96.15% |  97.56% |
| `components/comparison-view.tsx`                |     97.95% |   79.68% |   100.00% |  97.77% |
| `lib/catalog/rank-cards.ts`                     |     98.01% |   84.68% |   100.00% |  97.93% |
| `lib/account/data.ts`                           |     93.22% |   82.05% |   100.00% |  97.95% |
| `components/account-details.tsx`                |     95.16% |   95.65% |   100.00% |  98.18% |
| `app/login/page.tsx`                            |     80.00% |   50.00% |   100.00% | 100.00% |
| `app/signup/page.tsx`                           |     80.00% |   60.00% |   100.00% | 100.00% |
| `components/catalog-card.tsx`                   |     88.88% |   92.30% |   100.00% | 100.00% |
| `lib/account/validation.ts`                     |     90.00% |   92.30% |   100.00% | 100.00% |
| `components/results-filter-controls.tsx`        |     90.90% |   83.33% |   100.00% | 100.00% |
| `lib/catalog/visibility.ts`                     |    100.00% |   50.00% |   100.00% | 100.00% |
| `app/survey/page.tsx`                           |    100.00% |   57.14% |   100.00% | 100.00% |
| `app/admin/card-requests/page.tsx`              |    100.00% |   66.66% |   100.00% | 100.00% |
| `components/auth-form.tsx`                      |    100.00% |   73.33% |   100.00% | 100.00% |
| `lib/catalog/comparison.ts`                     |    100.00% |   75.00% |   100.00% | 100.00% |
| `components/site-header.tsx`                    |    100.00% |   76.66% |   100.00% | 100.00% |
| `components/card-catalog-editor.tsx`            |    100.00% |   76.92% |   100.00% | 100.00% |
| `lib/card-requests/admin-data.ts`               |    100.00% |   83.33% |   100.00% | 100.00% |
| `app/account/card-requests/page.tsx`            |    100.00% |   85.00% |   100.00% | 100.00% |
| `app/account/page.tsx`                          |    100.00% |   87.50% |   100.00% | 100.00% |
| `lib/data/catalog.ts`                           |    100.00% |   87.50% |   100.00% | 100.00% |
| `lib/results/query-string.ts`                   |    100.00% |   88.23% |   100.00% | 100.00% |
| `components/survey/survey-question-content.tsx` |    100.00% |   88.88% |   100.00% | 100.00% |
| `lib/account/server.ts`                         |    100.00% |   92.85% |   100.00% | 100.00% |
| `components/bookmark-button.tsx`                |    100.00% |   93.75% |   100.00% | 100.00% |
| `app/account/current-cards/page.tsx`            |    100.00% |        — |   100.00% | 100.00% |
| `app/account/dashboard/page.tsx`                |    100.00% |        — |   100.00% | 100.00% |
| `app/compare/page.tsx`                          |    100.00% |        — |   100.00% | 100.00% |
| `app/layout.tsx`                                |    100.00% |        — |   100.00% | 100.00% |
| `app/learn/page.tsx`                            |    100.00% |        — |   100.00% | 100.00% |
| `app/legal/page.tsx`                            |    100.00% |        — |   100.00% | 100.00% |
| `app/page.tsx`                                  |    100.00% |        — |   100.00% | 100.00% |
| `components/apply-link.tsx`                     |    100.00% |  100.00% |   100.00% | 100.00% |
| `components/card-artwork.tsx`                   |    100.00% |  100.00% |   100.00% | 100.00% |
| `components/survey/question-help.tsx`           |    100.00% |  100.00% |   100.00% | 100.00% |
| `components/survey/survey-question-step.tsx`    |    100.00% |        — |   100.00% | 100.00% |
| `lib/auth/types.ts`                             |    100.00% |        — |         — | 100.00% |
| `lib/auth/validation.ts`                        |    100.00% |  100.00% |   100.00% | 100.00% |
| `lib/catalog/filter-cards.ts`                   |    100.00% |  100.00% |   100.00% | 100.00% |
| `lib/catalog/filter-definitions.ts`             |    100.00% |  100.00% |   100.00% | 100.00% |
| `lib/config/enumerated-values.ts`               |    100.00% |        — |         — | 100.00% |
| `lib/results/missing-filters.ts`                |    100.00% |        — |   100.00% | 100.00% |
| `lib/storage/comparison-storage.ts`             |    100.00% |  100.00% |   100.00% | 100.00% |
| `app/account/account.css`                       |          — |        — |         — |       — |
| `app/globals.css`                               |          — |        — |         — |       — |
| `app/page.module.css`                           |          — |        — |         — |       — |
| `components/card-artwork.module.css`            |          — |        — |         — |       — |
| `components/comparison.module.css`              |          — |        — |         — |       — |
| `components/survey/types.ts`                    |          — |        — |         — |       — |
| `lib/account/types.ts`                          |          — |        — |         — |       — |
| `lib/card-requests/types.ts`                    |          — |        — |         — |       — |
| `lib/catalog/types.ts`                          |          — |        — |         — |       — |

### Files without behavioral Vitest tests

- **Zero executed lines.** `lib/auth/rate-limit.ts`, `lib/config/landing-categories.ts`, and `components/card-request-error.tsx`. The landing constant is unused and the homepage test covers links defined elsewhere. Both route error wrappers also have zero executed lines.
- **Some import or adjacent execution, with no direct behavioral Vitest assertions.** `lib/auth/actions.ts` loads for the auth forms but its function coverage is 0%. `lib/bookmarks/actions.ts` has 0% function coverage and the button suite mocks the action. `lib/bookmarks/data.ts` executes only optional lookup/fallback plumbing in page renders. `lib/auth/server.ts` is mostly mocked or reached via a fallback in page renders. The Playwright auth and bookmarks suites exercise happy paths through these modules.
- **No independent runtime behavior to unit-test.** `lib/account/types.ts`, `lib/card-requests/types.ts`, `lib/catalog/types.ts`, `components/survey/types.ts`, `components/card-artwork.module.css`, and `components/comparison.module.css` have zero runtime counters. `lib/auth/types.ts` has one executed state constant used by `AuthForm`. Type checking covers the type declarations. Browser tests contain some indirect styling checks for artwork and comparison.

Tests can assert component behavior through its parent. For example, `survey-form.test.tsx` exercises `QuestionHelp`, the question content, and the review step. A missing matching test filename alone is insufficient evidence of an untested file.

## Critical logic

### Ranking against `docs/card-ranking.md`

| Contract                                 | Existing assertions                                                                                                                                                                                                                                                               | Important gaps and implementation findings                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browse and survey modes                  | `tests/unit/catalog.test.ts` checks a null rating without survey answers. `tests/unit/results-explorer.test.tsx` loads browser survey answers in survey mode, checks a card's `Best match`, checks absence of `Alternative`, and verifies the clear action returns to `/results`. | Preload answers, browse with and without filters, and assert neutral order, filter-only reasons, and absence of survey badges. `ResultsExplorer` calls `rankCards` even in browse mode, which alphabetizes the all-zero scores. Confirm what neutral order should mean and assert it. Cover the server-saved mode separately.                                                                                                                                                    |
| Structured overlap and broader results   | `catalog.test.ts` checks groceries and online-shopping overlap and the low-confidence Flights explanation. `results-explorer.test.tsx` checks an all-miss fallback, current-card exclusion, and filters yielding no recommendations.                                              | Use exact-match and nonmatch cards in one fixture and assert which results remain. Exercise each travel subtype, match confidence and badge eligibility, exact subtype evidence versus generic travel, and category names mentioned only in text. Current mappings for the four travel subtypes are empty, so only generic `travel` can match those selections today. Check the case where only owned cards match while eligible broader cards remain.                           |
| Spending and caps                        | `catalog.test.ts` checks that a higher-value groceries card ranks first and that missing and unsupported spend have different explanations.                                                                                                                                       | Hold other signals fixed and swap relative monthly spend across two categories. Test zero/missing/mixed spend, monthly cap boundaries, after-cap rates including null and zero, quarter/year caps, and points/miles conversion with known and unknown point values. `cappedMonthlyValue` applies only monthly caps, although the contract calls out cap periods. The current fixture does not isolate spending weights from the primary-goal signal.                             |
| Credit, ratings, and explanations        | `catalog.test.ts` covers goal-based mode, a confirmed `Best match`, and several null ratings. `results-explorer.test.tsx` asserts a real `Best match` and the reading guide's badge legend.                                                                                       | Test unknown, outside, exact and above-threshold bands, a missing catalog requirement, retained visibility for outside credit, and card-level `Okay` and `Review fit` with their reasons. Add a true equal-score tie and two cards eligible for `Best match`. The unknown-credit reason always says `Okay`, even though the final rating can be null. A null catalog requirement is treated as `none` and can yield confirmed fit. Confirm the expected treatment of both cases. |
| Fee, goal, and extra-benefit preferences | `catalog.test.ts` checks that confirmed purchase protection adds two points and that unconfirmed balance transfer adds no reason. `results-explorer.test.tsx` checks the fee-relaxation notice and a fee mismatch reason.                                                         | Prove genuine fee-free results take precedence and all other filters survive fee relaxation with an actual nonmatching control card. Check all primary goals, income invariance, confirmed benefits as tie-breakers, and a benefit-rich card losing to a direct category/credit fit. Current fee relaxation is decided before search and category matching. A fee-free card that misses the selected categories can prevent a fee-bearing category match from being considered.  |

### Filter parsing and results URLs

- `tests/unit/results-query.test.ts` checks a comma-delimited value with duplicates and an invalid token, browse and survey URL generation, immutable addition/removal, and fallback for an unknown mode. Add repeated query parameters combined with commas, first-seen order across entries, trimming and empty/null input, malformed separators and URL characters, build/parse round trips, and `saved` plus mode-only URLs. An app-boundary test should exercise repeated `mode`/`filters`, unknown but well-formed slugs, and saved filters taking precedence over query filters. Pin what a stored `avoid` preference should do. `app/results/page.tsx` currently extracts all slugs as positive filters.
- `tests/unit/missing-filters.test.ts` checks missing-slug deduplication in original order and all references present. `tests/unit/catalog.test.ts` checks AND matching and no filters. `tests/unit/results-filter-controls.test.tsx` checks labels and add/remove callbacks. Add an empty catalog/empty references case and exercise the actual route-to-controls behavior for unknown filter slugs and the development-only diagnostics.
- `tests/unit/filter-definitions.test.ts` checks several category mappings, an unknown category, selected survey answer mappings, and known purchase protection/no foreign transaction fees versus generic descriptions. Add a table covering every survey category, exact versus general travel, `building_credit`, each intended airport/travel phrase, explicit negatives, and the intentionally neutral welcome-bonus/balance-transfer choices. Current benefit patterns are substring matches and can treat a description denying a benefit as evidence.

### Survey answers to filters

- `tests/unit/survey-config.test.ts` asserts the `no_history` + cashback + fee-decline mapping, the `unsure` case, filter deduplication when the score and goal overlap, preservation of other answers, and compatibility with the SQL-inserted filters and enum lists. `tests/unit/survey-validation.test.ts` has extensive malformed payload cases, value and size boundaries, consistent filter copies, and accepted `avoid`. `tests/unit/survey-storage.test.ts` covers round trips, invalid/legacy entries, and storage failures. `tests/app/survey-form.test.tsx` checks results navigation and actual stored answers, returning users, saving choice, and exclusive benefits. The catalog Playwright tests cover real survey-derived chips and results with the seeded catalog.
- Add table-driven derivation for each goal and credit band, especially `new_to_credit` and `building_credit` independently, the difference between `true`, `false`, and unanswered fee choices, and both causes of `wants_travel_rewards`. Assert exact filters, exact spending rows, deduplication and maximum selection count, unknown values, exclusive benefit handling, and valid round trips back to form values. Exercise blank, zero, negative, nonfinite, over-limit, and unselected spend at derivation time. `deriveSurveySubmission` accepts any positive finite value, while `isSurveySubmission` imposes a database-safe maximum. The validation tests exercise that maximum separately from form-to-submission behavior. Several travel categories can preserve spend in the payload even though the current form marks them as unsupported for entry.

### Auth validation, redirect, and rate limiting

- **Validation.** `tests/unit/auth-validation.test.ts` covers 3/30-character bounds, valid and invalid username characters, case-preserving conversion to the internal login identifier, and password length/digit rules. `tests/app/auth-form.test.tsx` checks accessible form attributes and signup requirements. `tests/e2e/auth.spec.ts` covers signup, session, signout, login, and a generic wrong-credentials message. Missing direct action tests include malformed or missing `FormData`, valid and invalid action inputs, duplicate-user error variants, failed sign-in after successful signup, generic provider errors, and whether rejected requests avoid account writes.
- **Redirect.** `tests/unit/next-path.test.ts` accepts a local path with a query and fragment and rejects absolute HTTPS URLs, protocol-relative URLs, JavaScript URLs, and leading backslashes. The supplied `//evil.com` and `https://evil.com` fall back under the same checks. Login supplies `/results` as the default and signup supplies `/`. Source review found a gap in the output invariant. The helper checks the input and the parsed origin, then returns the normalized pathname and suffix without rechecking whether that output is a single-slash local path. Path normalization can produce a pathname beginning with two slashes, which can be interpreted as an external destination when reused as a redirect. Add normalized-output and control-character cases, missing/empty values and custom fallback, and assert the actual destination at the action boundary. The normalized-path concern is from source review.
- **Rate limiting.** `lib/auth/rate-limit.ts` has zero coverage and `account-actions.test.ts` mocks it to allow every request. The code chooses the first forwarded address, then the real-IP header, uses a development loopback default, and calls a privileged RPC for 10 attempts per purpose/IP per fixed 15-minute bucket. It denies for missing production IP, RPC errors, or results other than `true`. Test address selection under the hosting proxy's trusted-header contract, production missing IP, the exact clock boundary, login versus signup, false/error/exception handling, and callers making no credential or account update calls when denied. A disposable-DB test should check the last allowed/first denied attempt, reset across buckets, purpose/IP isolation, atomic concurrent attempts, and service-only RPC grants.

### Account avatar uploads

The server reads the uploaded bytes and passes them to Sharp. `prepareAvatar` checks decoded JPEG/PNG/WebP format against `file.type`, rejects multiple pages, uses a 16-million-pixel decoder limit, and re-encodes to WebP within 512 × 512. It uses the declared MIME type as one validation input. `tests/unit/account-validation.test.ts` runs real Sharp with a PNG, checks WebP and output width, and rejects fake PNG bytes, a disallowed declared MIME type, and an oversized buffer. `tests/unit/account-actions.test.ts` covers owner-scoped upload, metadata write, old-file cleanup, and recovery when upload or metadata writes fail. `tests/unit/account-server.test.ts` checks signed-URL ownership and expiration. `tests/app/account-details.test.tsx` checks client-side rejection and the Playwright account flow exercises persistence.

Add real JPEG and WebP successes, a valid image with a mismatched allowlisted MIME type, truncated valid image bytes, animated input, oversized dimensions with a small compressed size, exact byte limit, and output format plus both dimensions. Send invalid bytes through `saveAccountDetails` itself and assert no upload or metadata write. Assert that old-photo deletion happens after metadata commit and that a foreign prior path never becomes a deletion target.

### Bookmark authorization

`toggleBookmark` validates the card ID and boolean, requires `auth.getUser()`, and scopes its writes to the session user. A signed-out call returns an error before writes. The action accepts no target user. Removing a card only deletes the caller's row, so a removal with only another user's bookmark present is a successful no-op. The migration also gives authenticated users owner-only SELECT, INSERT, and DELETE policies and gives anonymous users no table grants. `tests/app/bookmark-button.test.tsx` mocks the action and covers login routing, optimistic state, and rollback. `tests/app/uncovered-pages.test.tsx` checks the guest page redirect. `tests/unit/results-explorer.test.tsx` supplies saved IDs as props. `tests/infrastructure/database-foundation.test.ts` checks policy names in SQL text. `tests/e2e/bookmarks.spec.ts` checks the guest redirect and one user's add/remove flow.

Missing checks include calling the action directly signed out and verifying no writes, an invalid card ID or toggle value, inactive/missing catalog cards, successful idempotent add, write failure and revalidation, and session-owner scoping on every query. Add a two-user database test showing one user cannot read, create, or delete bookmarks on behalf of another and a delete leaves the other row intact. The existing UI and migration-text tests do not establish runtime isolation.

### Catalog seed generator validations

`tests/unit/card-seed-generator.test.ts` covers quoted commas, CRLF, embedded newlines, escaped quotes, an unterminated quoted field, non-HTTPS apply URLs, and an aggregated diagnostic for invalid network, missing annual fee, invalid boolean, duplicate card slug, orphan reward, cap/period mismatch, and missing `other` reward. Its positive fixtures assert SQL escaping, ignored internal columns, the approved no-rewards override, fee filter and category-focus assignments, and checked-in seed equality with the real CSV exports. `scripts/` was outside the requested coverage measurement.

Add cases for empty/missing CSVs, duplicate/missing headers, other quote errors, required card fields, bad reward/credit/category/period enums, malformed or out-of-range decimals, duplicate reward keys, missing benefits and invalid benefit sort order or foreign key, and both directions of cap/period pairing. Assert arrayed diagnostics with source and row using one generator invocation per fixture. Compare generator acceptance with database constraints for precision, sort-order ranges, and dates. `apply_url` currently has a prefix check only, so a malformed string starting with `https://` can pass. Clarify the URL contract and exercise full-URL validity if required.

## Skipped tests and files

At the audited revision, the default run reports **19 skipped tests in two skipped files**. The 13-in-one count in the issue matches the survey suite alone. The publishing suite adds six opted-out cases. Both use `describe.runIf(process.env.RUN_DATABASE_TESTS === '1')` and need local Docker/Supabase, disposable databases and database fixtures. Keep the default skip for each case below. Run both suites in a separately configured database job so their checks run routinely. The existing PR workflow does not enable them.

[`tests/unit/survey-transactions.integration.test.ts`](../tests/unit/survey-transactions.integration.test.ts) · 13 tests. The code and `6e57bd4` document the disposable-database opt-in. A later comment explains that cases start several Docker/psql processes.

1. `saves and clears the complete state without changing unrelated preference fields`
2. `keeps functions invoker-scoped and denies anonymous execution`
3. `uses the session owner even if a direct caller supplies another user ID inside JSON`
4. `rolls back a save failing at user_preferences INSERT OR UPDATE`
5. `rolls back a save failing at user_category_spend DELETE`
6. `rolls back a save failing at user_category_spend INSERT`
7. `rolls back a save failing at user_filter_preferences DELETE`
8. `rolls back a save failing at user_filter_preferences INSERT`
9. `rolls back a clear failing at user_preferences UPDATE`
10. `rolls back a clear failing at user_category_spend DELETE`
11. `rolls back a clear failing at user_filter_preferences DELETE`
12. `rolls back the first profile insert and all survey writes on a late constraint failure`
13. `clears a never-saved account without creating or changing stored state`

[`tests/unit/card-publishing.integration.test.ts`](../tests/unit/card-publishing.integration.test.ts) · 6 tests. The opt-in arrived with `5daf06d`. The helper clones local schemas into a generated database, applies the publishing migrations there, and inserts controlled fixtures. The suite checks authorization, transactionality, and concurrency using real Postgres.

1. `derives ownership and isolates history; denies forged writes and role escalation`
2. `publishes a complete card exactly once and records the reviewer`
3. `rolls back the entire publication on a child record failure`
4. `requires verification and rejects invalid catalog fields even through direct RPC calls`
5. `links existing cards without inserting duplicates and requires rejection notes`
6. `serializes concurrent admin decisions`

One conditional Playwright skip also exists. Keep `card request is reviewed, published, and visible in owner history` in `tests/e2e/card-requests.spec.ts` gated on a local app, local Supabase and a server-only test key. The code states that it performs privileged setup against an isolated local stack. Playwright is outside the Vitest counts.

## Test quality

- **Render smoke tests.** I found no assertion-free render-only cases in the default Vitest suites. The closest are the guest login/signup and first survey question cases in `tests/app/uncovered-pages.test.tsx`, the current-cards wrapper in `tests/app/current-cards-page.test.tsx`, and the dashboard shell in `tests/app/account-dashboard-page.test.tsx`. These check concrete headings, controls, or mocked child markup. Keep their wiring/accessibility checks and give route behavior its own assertions where warranted.
- **Data dependencies.** `tests/infrastructure/database-foundation.test.ts` relies on literal names, links, and exactly ten occurrences of a seed date. Test card-record semantics in parsed data or a local database if those literals are meant to represent a maintained contract. `tests/unit/card-seed-generator.test.ts` deliberately compares the generated SQL to the checked-in seed. That equality is valuable as a drift check and should stay separate from the small fabricated fixtures that test validation. `tests/unit/survey-config.test.ts` depends on migration text and its SQL formatting. Playwright catalog and comparison tests rely on a locally seeded catalog, sometimes with precise membership or named cards. For example, `tests/e2e/catalog.spec.ts` expects a broader fallback because its current seeded cards do not match the survey categories. Use a controlled fixture for behavior that should survive catalog changes. `tests/e2e/bookmarks.spec.ts` requires a nonempty catalog and selects the first visible result.
- **Order and shared state.** No default Vitest case showed a required prior test in source review or the repeated same-order runs. Survey and comparison tests seed browser storage themselves and clear it at test boundaries. `tests/app/uncovered-pages.test.tsx` leaves its shared redirect mock's throwing implementation and call history configured after the guest-bookmarks case. Reset it when adding cases that exercise redirects. The database suites use fresh users per test on a shared schema, so fixture cleanup still matters. In Playwright `tests/e2e/auth.spec.ts`, the serial wrong-password test uses the username created by the preceding signup test. Running it alone could pass against a nonexistent user because the error is intentionally identical. Provision its user in that test and remove the dependency.
- **Names stronger than their assertions.** In `tests/unit/catalog.test.ts`, `orders cards by survey fit before using card name as a tie breaker` expects the same order for a stronger score or alphabetical sorting and has no equal-score fixture. In `tests/unit/results-explorer.test.tsx`, `explains survey ordering, badges, and broader fallback results` checks help text, legend badges, and a fallback notice, without asserting actual card order. Its `relaxes only the annual-fee filter` fixture gives every card the other active slug, so relaxing all filters could still pass. In `tests/unit/survey-config.test.ts`, `accepts saved spend for every category the survey allows users to select` supplies only three of nine categories and checks only payload validity. Its `derives only filter slugs present in the seeded catalog` iterates a mapping-derived constant against migration text without running derivation. In `tests/unit/account-validation.test.ts`, `rejects forged, corrupt, disallowed, and oversized photos` uses one fake PNG for both forged and corrupt and lacks a distinct truncated-image case. In `tests/app/account-dashboard-page.test.tsx`, `renders the authenticated dashboard shell with account data` checks a heading and constant mocked child markup. It cannot detect missing auth gating or dropped props.

### Individual tests over two seconds

Vitest JSON execution durations identified five distinct tests above 2 s in at least one sample. Each exceeded 2 s once. The range includes the instrumented run and all five baseline runs.

| File and test                                                                                                   | Runs exceeding 2 s | Range across all six runs |
| --------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------: |
| `tests/app/account-roster.test.tsx` · opens the catalog with current cards selected and saves the catalog order | Coverage 3.09 s    |               0.47–3.09 s |
| `tests/app/survey-form.test.tsx` · opens a question hint and closes it when clicking elsewhere                  | Coverage 3.02 s    |               0.44–3.02 s |
| `tests/app/card-requests.test.tsx` · keeps the request form accessible when history loading fails with 42703    | Coverage 2.40 s    |               0.28–2.40 s |
| `tests/app/comparison.test.tsx` · adds cards, preserves selection through search, links to compare and removes  | Run 3 2.24 s       |               0.66–2.24 s |
| `tests/app/survey-form.test.tsx` · offers an explicit save choice while keeping unsaved results available       | Run 2 2.15 s       |               0.38–2.15 s |

## Five sequential repeat runs

Validation ran five sequential `npx --no-install vitest run` invocations with `--no-cache` and default and JSON reporters. These are separate from the coverage run, with the default test selection and scheduling. This samples repeatability on one machine with the default ordering. Database and browser flakiness and order permutations are outside the sample.

| Run | Elapsed | Files passed / skipped | Tests passed / skipped | Failures | Exit |
| --: | ------: | ---------------------: | ---------------------: | -------: | ---: |
|   1 |  28.01s |                 51 / 2 |               336 / 19 |        0 |    0 |
|   2 |  23.24s |                 51 / 2 |               336 / 19 |        0 |    0 |
|   3 |  32.19s |                 51 / 2 |               336 / 19 |        0 |    0 |
|   4 |  19.38s |                 51 / 2 |               336 / 19 |        0 |    0 |
|   5 |  20.36s |                 51 / 2 |               336 / 19 |        0 |    0 |

No test failed in any of the five runs.

## Prioritized follow-up

| Priority | Test file to add or change                                                                                                                                     | Cases and reason                                                                                                                                                                                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | `tests/unit/next-path.test.ts`, new `tests/unit/auth-actions.test.ts`                                                                                          | Enforce a same-origin redirect after normalization, check fallback and unusual characters, and assert login/signup destinations and no credential writes on invalid or denied requests. Protects the post-authentication boundary.                                                           |
| High     | New `tests/unit/auth-rate-limit.test.ts` and `tests/unit/auth-rate-limit.integration.test.ts`                                                                  | Freeze time, check trusted-header inputs, missing IP, RPC failures, 10th/11th call, bucket reset, isolation, concurrency and service-only grants. Catches brute-force control regressions and accidental lockouts.                                                                           |
| High     | New `tests/unit/bookmark-actions.test.ts`, `tests/unit/bookmark-data.test.ts`, and `tests/unit/bookmark-ownership.integration.test.ts`                         | Check direct guest rejection, current-user scoping, inactive/invalid cards, idempotent changes, write failures, and two-user RLS read/write/delete isolation. Protects saved user data.                                                                                                      |
| High     | `tests/unit/account-validation.test.ts`, `tests/unit/account-actions.test.ts`                                                                                  | Check mismatched format/MIME, truncated and animated files, pixel/byte boundaries, no writes for invalid input, normalized output, and old-file cleanup ordering and ownership. Protects the upload and storage boundary.                                                                    |
| High     | `tests/unit/catalog.test.ts`, `tests/unit/results-explorer.test.tsx`                                                                                           | Add contract fixtures for cap periods, after-cap rates, comparative spend weights, credit status and reasons, ties and multiple best matches, benefits ordering, category/no-fee fallback, and neutral browsing with stored answers. Ranking mistakes directly change which cards users see. |
| High     | `tests/unit/survey-transactions.integration.test.ts`, `tests/unit/card-publishing.integration.test.ts`                                                         | Preserve the opt-in gates and run both in dedicated CI against disposable databases. Validates permissions, rollback, and concurrent publishing on the actual database engine.                                                                                                               |
| Medium   | `tests/unit/results-query.test.ts`, `tests/unit/missing-filters.test.ts`, `tests/unit/filter-definitions.test.ts`, new `tests/app/results-page.test.tsx`       | Exercise repeated/malformed query parameters, round trips in all modes, development warnings, saved `avoid` policy, exact/general travel and negated benefit descriptions. Prevents disappearing or mislabeled results.                                                                      |
| Medium   | `tests/unit/survey-config.test.ts`, `tests/unit/survey-validation.test.ts`, `tests/app/survey-form.test.tsx`                                                   | Assert exact mappings and normalization across all relevant answers, spend boundaries, normalization of exclusive benefits, and round trips. Prevents mismatches between stored answers, URL chips and recommendations.                                                                      |
| Medium   | `tests/unit/card-seed-generator.test.ts`                                                                                                                       | Test schema/header validation, enum/numeric/date/URL constraints, reward uniqueness, orphan benefit rows, and precise diagnostics with temporary inputs. Catches bad catalog imports before seed generation.                                                                                 |
| Medium   | `tests/e2e/auth.spec.ts`, `tests/e2e/catalog.spec.ts`, `tests/infrastructure/database-foundation.test.ts`                                                      | Create auth fixtures in the tests that use them and replace brittle exact seed text or incidental live-catalog membership with controlled semantic assertions where feasible. Reduces false passes and catalog-driven failures.                                                              |
| Low      | `tests/app/card-requests.test.tsx`, `tests/app/uncovered-pages.test.tsx`, `tests/app/account-dashboard-page.test.tsx`, `tests/app/current-cards-page.test.tsx` | Check error-boundary retry, reset shared mocks, and verify route authorization/data forwarding for mocked children. Covers failure recovery and page wiring.                                                                                                                                 |
| Low      | `tests/app/account-roster.test.tsx`, `tests/app/survey-form.test.tsx`, `tests/app/card-requests.test.tsx`, `tests/app/comparison.test.tsx`                     | Profile the slow cases listed above, split independent assertions where helpful, and preserve keyboard/interaction coverage. Use the timing evidence before changing timeouts.                                                                                                               |

For `vitest.config.ts`, include `app/**/*.{ts,tsx}`, `lib/**/*.{ts,tsx}`, and `components/**/*.{ts,tsx}`. This preserves the existing TypeScript scope and includes cold files. Start with combined minimums of **80% statements, 75% branches, 85% functions, and 82% lines**. The measured margins are 1.95, 2.54, 2.76, and 1.92 percentage points respectively. Preserve the current 80% app-only lines/functions floor as a scoped threshold if maintaining the existing gate separately. Ratchet combined thresholds after the high-priority additions and track the zero-function modules separately so an aggregate pass cannot hide them. Keep the generator's fixture tests in the default suite and consider measuring it separately once its validation cases expand.
