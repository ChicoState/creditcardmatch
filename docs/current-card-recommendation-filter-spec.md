# Spec: Current-Card Recommendation Filtering

## Objective

Keep personalized recommendations useful for signed-in users by excluding
cards already listed in their private Current Cards roster. This applies to
fresh survey results and recommendations regenerated from saved survey answers.

## Behavior

- Read exclusions from the authenticated user's `user_card_roster` rows.
- Apply the exclusion only to `mode=survey` and `mode=saved` results.
- Leave ordinary catalog browsing and manually selected filters unchanged.
- Silently remove owned cards when other recommendations remain.
- When every otherwise-matching recommendation is already owned, explain why
  no cards are shown and link to `/account/current-cards`.
- Continue using fresh catalog matching; do not read or write the reserved
  `recommendations` table.

## Security and data boundaries

- Derive the user ID from the server-side Supabase session.
- Query only the current user's `user_card_roster.card_id` values.
- Never accept a user ID or roster list from the browser.
- Anonymous users receive the existing recommendation behavior.

## Success criteria

- A rostered card does not appear in fresh survey recommendations.
- A rostered card does not appear in saved-survey recommendations.
- A non-rostered recommendation remains visible without an explanatory notice.
- If all candidates are rostered, the empty state explains the exclusion and
  links to Current Cards.
- Existing browse, ranking, fallback, bookmark, and comparison behavior stays
  unchanged.

## Verification

- Vitest covers roster lookup, partial exclusion, and the all-owned state.
- Playwright covers adding a Current Card and viewing survey recommendations.
- Run `npm run verify`, `npm run build`, and applicable browser tests.
