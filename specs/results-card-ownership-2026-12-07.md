# Feature: Show Current Cards on results

## Feature description

Add a **Show Current Cards** button beside result search and show an **Owned
Card** or **Not Owned** badge beside the bookmark control on each visible card
for signed-in users. Apply it to catalog browsing, fresh survey recommendations,
and recommendations from saved survey answers.

## User story

As a signed-in user, I want to see which result cards are on my Current Cards
list so I can recognize cards I already have while browsing and comparing offers.

## Problem statement

The shared results card shows bookmark state, but gives no indication of Current
Cards membership. The results page already loads the roster for survey modes to
exclude owned recommendations. Catalog browsing currently skips that lookup.

## Solution statement

Use the signed-in user's Current Cards membership by catalog card ID. Render a
read-only badge that updates when the user adds or removes a card through Current
Cards and returns to results. Bookmark state is independent. Omit the badge for
signed-out visitors and when ownership data is unavailable.

The toggle starts off and hides owned cards in all three results modes. Turning
it on includes owned cards alongside other matches and retains the active search,
filters, and ranking. The all-owned empty state points to the toggle and the
Current Cards page. See the [user-facing behavior spec](../docs/current-card-recommendation-filter-spec.md).

## Relevant files

- `app/results/page.tsx` loads results data for browse, fresh survey, and saved
  survey modes.
- `lib/account/data.ts` contains the owner-scoped `getCurrentCardIds()` lookup.
- `components/results-explorer.tsx` manages ownership visibility and renders
  result cards.
- `components/catalog-card.tsx` and `app/globals.css` define the shared card and
  its labels. The Bookmarked cards page also uses this card.
- `lib/account/actions.ts` handles saving the roster, removing cards, and undoing
  removal through the add action.
- `tests/unit/results-explorer.test.tsx` and `tests/unit/current-card-ids.test.ts`
  cover relevant rendering and data access. `tests/e2e/saved-survey.spec.ts`
  documents the real saved-survey flow.

### New files

- `tests/e2e/results-card-ownership.spec.ts` exercises roster changes and badges
  through the browser.

## Implementation plan

### Phase 1: Verify the behavior with focused tests

Add component assertions scoped to individual result cards. Add a dedicated
Playwright flow using local Supabase and an isolated test account.

### Phase 2: Render ownership from the existing roster

Read roster IDs for all results modes through the authenticated server-side
lookup. Use the same ID set for the toggle and badge text. Pass the shared card
an optional ownership value so the label is scoped to results.

### Phase 3: Refresh results after Current Cards updates

Invalidate `/results` after successful roster changes so returning through app
navigation shows the saved state. Confirm the browse and recommendation flows
against the local stack.

## Step-by-step tasks

### 1. Add regression coverage

- In Vitest, assert both exact labels and the off/on/off behavior in all three
  modes, including a bookmarked card absent from the roster. Cover signed-out
  and unavailable ownership and the all-owned message.
- In the dedicated Playwright spec, select a seeded result card with a stable
  identifier. Verify **Not Owned** before and after bookmarking it. Add it via
  Current Cards, navigate back within the app and verify **Owned Card**, then remove
  it and verify **Not Owned** again. Exercise both fresh and saved survey modes
  with valid answers. Use a card known to appear for those answers before it is
  added to the roster. Confirm the toggle reveals it with **Owned Card** while
  a second result shows **Not Owned**.

### 2. Connect the badge to Current Cards data

- Load roster IDs from `getCurrentCardIds()` for browse as well as survey modes.
  Treat a successful empty roster as known. If the roster lookup fails, keep
  results usable and omit ownership controls and labels.
- Derive membership from a single set of roster IDs. Pass the card an optional
  boolean for authenticated results with known ownership. Render plain visible
  text inside `.card-labels` with readable contrast. Verify wrapping at a narrow
  viewport with a long card name and multiple badges. Expose the toggle as a
  button with `aria-pressed` beside search.
- Verify the shared card's Bookmarked cards caller omits the ownership prop.
  Run the focused Vitest tests before moving to navigation coverage.

### 3. Refresh results and run validation

- Add `revalidatePath('/results')` after successful add, remove, and bulk-save
  actions in `lib/account/actions.ts`. Verify the badge after client-side
  navigation, including undo if it re-adds the card.
- Run the commands below with the existing Node 24 and local Supabase setup.

## Testing strategy

Vitest covers card-level rendering and survey filtering. Playwright verifies
that persisted membership reaches the right card after navigation and that
bookmark actions remain independent. Check anonymous browsing, empty rosters,
unavailable ownership, and cards with multiple labels.

## Acceptance criteria

- Signed-in catalog, fresh survey, and saved survey results start with current
  cards hidden. Turning on **Show Current Cards** reveals those that match.
- Results display **Owned Card** for matching cards in Current Cards and
  **Not Owned** for other visible cards.
- Adding or removing a card through Current Cards updates its catalog badge on
  return to results.
- The badge is plain text and absent for anonymous visitors or unavailable
  ownership. Bookmark actions continue to reflect bookmark state independently.

## Validation commands

```sh
npm test -- tests/unit/results-explorer.test.tsx tests/unit/current-card-ids.test.ts
npm run verify
npm run build
npm run test:e2e -- tests/e2e/results-card-ownership.spec.ts tests/e2e/bookmarks.spec.ts tests/e2e/saved-survey.spec.ts --project=chromium --workers=1
git diff --check
```

Use an already configured local Supabase stack with the catalog and roster
schema available. The feature reuses the existing schema and dependencies.
