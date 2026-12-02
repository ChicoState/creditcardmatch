# Spec: Production Survey Question Reconciliation

> Historical implementation specification. The approved 2026-12-02 survey
> revision is documented in [`survey-revision-spec.md`](./survey-revision-spec.md)
> and [`ADR-003`](./decisions/003-survey-revision.md). When this document
> conflicts with those documents, the revision specification is authoritative.

## Objective

Replace the placeholder Phase 2a survey questions with a focused, one-question-
at-a-time wizard that uses the agreed prototype question set where it improves
visitor clarity. Keep anonymous survey completion, local persistence, and the
current catalog-results flow working without a schema migration.

The survey must support visitors who have no credit history, comparing a better card,
or broadly exploring options. No-credit-history is inferred from the selected credit
score band; no separate visitor-journey question is added.

## Current Constraints

- `cashback`, `no-credit-history`, and `no-annual-fee` can affect the survey
  result filter set today. Annual-fee filtering has a broader-results fallback
  when it would otherwise produce no cards.
- Survey results rank cards using the current category, spending, credit,
  annual-fee, goal, and confirmed-benefit signals after active-filter
  intersection.
- The survey may use the supported catalog filters `cashback`,
  `no-credit-history`, and `no-annual-fee`; no new filter rows are part of this
  work.
- The local catalog currently has `Groceries`, `Dining`, and `Travel` reward
  categories. A migration to add more category rows is explicitly out of scope.
- Anonymous survey answers are stored locally. Authenticated server-side saving
  remains Phase 2b work.

## Final Question Flow

| Step | Question and response                                                                                                                                               | Required | Current Phase 2a behavior                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Annual income: `$40,000 or less`, `$40,001–$60,000`, `$60,001–$80,000`, `$80,001–$100,000`, or `More than $100,000`                                                 | Yes      | Save a stable `income_range` value; do not filter results.                                                                                        |
| 2    | Estimated credit score: `Excellent (740+)`, `Good (670–739)`, `Fair (580–669)`, `Building/no score yet`, or `I'm not sure`                                          | Yes      | Save `credit_score_band`. `Building/no score yet` adds `no-credit-history`; all other answers add no score filter.                                |
| 3    | Primary goal: cash back, travel rewards, building credit, low/no annual fee, or introductory 0% APR                                                                 | Yes      | Cash back adds `cashback`; building credit adds `no-credit-history`; retain other selections and use supported goals in survey ranking.           |
| 4    | Up to three priority spending categories: groceries, dining/food delivery, gas, travel, shopping, transit/rideshare, streaming/entertainment, or everyday purchases | Yes      | Retain the selected priorities locally and use them in survey ranking where catalog reward mappings exist.                                        |
| 5    | Positive, nonzero monthly amounts for the selected priority categories                                                                                              | Yes      | A selected category requires a positive amount. Retain every selected category and amount locally, including categories not yet used by matching. |
| 6    | Comfortable paying an annual fee? Yes or no                                                                                                                         | Yes      | Save `accepts_annual_fee`; `No` attempts the `no-annual-fee` filter and falls back to broader cards if needed.                                    |
| 7    | Extra interests: no foreign transaction fee, airport/travel benefits, purchase protection, welcome bonus, balance-transfer offer, or none in particular             | No       | Multi-select with exclusive `None in particular`; retain selections locally and use confirmed benefits in survey ranking.                         |

## Submission Contract

`SurveySubmission` remains the local-storage contract for anonymous completion.
It will add explicit, typed fields for:

- `primary_goal`;
- up to three `priority_category_slugs`; and
- `extra_benefit_slugs`.

Existing fields continue to carry the values the Phase 2a data model already
recognizes:

- `income_range` uses a stable range slug;
- `credit_score_band` uses a stable score-band slug, with `none` for
  `Building/no score yet` to preserve the current no-credit-history mapping;
- `accepts_annual_fee` is the selected yes/no value; and
- `card_filter_preferences` contains only supported live filters and has no
  duplicate `filter_slug` entries.

The implementation must not add filter rows, card-filter assignments, ranking
logic, migrations, or server-side save handlers. The new locally retained fields
are intentionally not persisted to Supabase until a future Phase 2b schema and
save-flow decision exists. Future account saving must use an explicit “Save
results” action; it is not part of this implementation.

## User Experience and Accessibility

- Keep the existing wizard pattern: progress text, one question per screen,
  previous/next controls, editable review, and a final results action.
- Explain that income and credit-score answers are estimates used to identify
  suitable cards.
- Disable advancing from required single-choice questions until an answer is
  selected, using native validation as a fallback.
- Enforce a three-category maximum and make the exclusive benefit option clear
  to mouse, keyboard, and assistive-technology users.
- The review screen must show every answer, including answers that do not
  currently change results.
- The results summary must distinguish answers used for current matching from
  answers retained for future matching.
- The results page must provide a clear-data action that returns the visitor to
  blank-slate catalog browsing.

## Testing Strategy

- Unit-test `deriveSurveySubmission` for every live filter mapping and for
  retained-but-non-filtering answers.
- Component-test question order, required validation, the three-category cap,
  exclusive extra-benefit option, review edits, and local result navigation.
- Update the existing Playwright survey paths to complete the seven-step wizard
  and assert the same current catalog-result URLs.

## Boundaries

- Always: preserve Phase 2a local storage and current result URLs; use stable
  machine values rather than display labels; retain selected non-filtering
  answers for review.
- Ask first: schema migrations, catalog filter additions, card assignments,
  ranking-policy changes, or Phase 2b server persistence.
- Never: imply an answer changes results when it does not, write to remote
  Supabase, or commit local environment values or keys.

## Success Criteria

- A visitor can complete all seven steps, revise an answer, and open results.
- Cash back and building-credit paths preserve their current result filtering.
- All other agreed answers are visible in review and survive the local
  submission handoff without changing current filters.
- Existing unit, component, and browser coverage passes after updates.
