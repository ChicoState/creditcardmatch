# Spec: Current-Card Recommendation Filtering

## Objective

Help signed-in users find new cards by default and compare existing cards with
other matches when needed. This applies to catalog browsing, fresh survey
results, and recommendations regenerated from saved survey answers.

## Behavior

- Read ownership from the authenticated user's `user_card_roster` rows.
- Start with **Show Current Cards** off. Turning it on includes owned cards that
  match the current search and filters, in their existing rank order.
- Label visible results **Owned Card** or **Not Owned** beside the bookmark
  control when ownership is known.
- When every otherwise-matching card is owned and hidden, explain how to show
  the matches and link to `/account/current-cards`.
- Continue using fresh catalog matching.

## Security and data boundaries

- Derive the user ID from the server-side Supabase session.
- Query only the current user's `user_card_roster.card_id` values.
- Never accept a user ID or roster list from the browser.
- Anonymous users and users whose ownership data is unavailable can browse the
  results without ownership controls or labels.

## Success criteria

- A matching rostered card appears with **Owned Card** only when the toggle is
  on. Other matching cards show **Not Owned** in either state.
- If all candidates are rostered, the empty state explains the exclusion and
  points to the toggle and the Current Cards page.
- Bookmarks and ownership are independent. Results reflect roster changes when
  the user returns from Current Cards.

## Verification

- Vitest covers roster lookup, all results modes, and the all-owned state.
- Playwright covers adding and removing a Current Card and using the toggle in
  catalog and survey results.
- Run `npm run verify`, `npm run build`, and applicable browser tests.
