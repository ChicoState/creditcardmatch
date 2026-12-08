# Spec: Account Dashboard

## Objective

Give signed-in users a private account dashboard where they can see which
current card to use for each spending category, edit the monthly spending
amounts collected by the survey, and understand their estimated annual
rewards.

## Scope

- Add an `Account` button to the signed-in navbar.
- Require authentication for `/account`; redirect signed-out visitors to
  `/login?next=/account`.
- Display the Auth email as read-only account information.
- Display saved survey category spending and monthly amounts.
- Manage a unique per-user “My Current Card Roster” using active catalog cards.
- Add cards through a searchable picker and remove cards with immediate removal
  plus an undo action.
- Allocate each saved spending category to the best available roster rates in
  dollar terms. After a card reaches a bonus cap, compare its remaining earn
  rate with other cards for the rest of that spending.
- Let users edit saved monthly category amounts from the dashboard.
- Let users use one category editor to select which categories appear and
  contribute to the dashboard calculation.
- Preserve category visibility settings when the user leaves and returns to
  the dashboard in the same browser.
- Let users toggle the reward-rate detail shown below each recommended card.
- Show cashback, travel points, point-to-dollar value, and net annual rewards
  after annual fees.
- Put a collapsed “How did we calculate this?” section at the bottom. Show the
  spending, earn rates, caps, redemption estimates, annual fees, and net total
  from the actual calculation.
- Offer an optional card recommendation action for cards outside the roster,
  ranked by additional rewards above the current roster's best card per
  category, after the candidate card's annual fee.
- Name the current card and category whenever a suggested card earns more
  for spending in a category already covered by the roster.
- Name the category when a suggested card earns rewards on spending in a
  category with no matching roster card.
- Keep the roster independent from matchmaking.

Manual card entry, email changes, password settings, direct editing of survey
answers, and matchmaking changes are out of scope.

## Reward estimates

- Compare the highest sourced redemption estimates modeled for each travel
  card, including airline and hotel transfers. Apply the transfer ratio to the
  partner's point value before comparing it with the card's catalog valuation.
  Use the catalog valuation for other cards when it is available.
- Redemption values are maintained estimates and depend on award availability.
  The dashboard shows the selected redemption and its source.
- Use recurring monthly spending to estimate monthly, quarterly, and annual
  category caps. Use the card's uncapped base rate when a category has no
  specific rate or when its after-cap rate is missing. Caps shared between
  multiple categories require data that the current catalog does not provide.

## Data and security

- `user_card_roster` stores `(user_id, card_id)` with a composite primary key.
- Row-level policies permit authenticated users to read and mutate only their
  own roster rows.
- Dashboard reads and mutations verify the Supabase Auth user server-side.
- Dashboard loading depends on the roster, catalog, and category spending. It
  does not read the saved-survey JSON or timestamp used by account details and
  saved matchmaking results; unavailable saved-survey fields cannot block it.
- Survey answers remain locally available to anonymous users; signed-in survey
  submissions are also persisted to the existing owner-scoped survey tables so
  the account dashboard can show them across devices.

## Success criteria

- An authenticated user sees a category recommendation table and annual
  rewards summary when they have saved spending and roster data.
- The rewards dashboard is available from the signed-in account dropdown,
  while the primary navbar remains focused on public discovery pages.
- A user can edit a monthly category amount and see the dashboard calculation
  update after saving.
- A user can select or deselect categories from one edit control without
  separate per-row edit buttons.
- The category recommendation can show earning details such as “3% cashback”
  and hide them with a toggle.
- Rewards are calculated using catalog rates, caps, point values, and annual
  fees; cashback and travel rewards remain separately visible.
- A user can request optional recommendations for cards outside their roster;
  each recommendation counts only positive incremental value over the best
  current-roster card in each category, then subtracts that candidate's
  annual fee.
- A user can search active catalog cards, add each card at most once, and see
  its name, issuer, and rewards type.
- A user can remove a card immediately and undo that removal.
- An empty roster offers “Add your first card”.
- An unauthenticated request cannot read or mutate another user’s data.
- Existing matchmaking behavior remains unchanged.

## Verification

- Unit and component tests cover roster duplicate prevention, search, removal,
  undo, spending display, and authenticated navigation.
- Supabase migration tests verify the roster table, grants, and RLS policies.
- `npm run verify`, `npm run build`, and applicable Playwright coverage pass.
