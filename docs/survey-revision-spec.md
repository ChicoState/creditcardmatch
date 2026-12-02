# Survey Revision Specification

## Status

Approved for implementation planning. This document records the decisions
from the survey review and supersedes conflicting survey-question details in
`docs/survey-implementation-spec.md` when the two documents differ.

## Objective

Make survey answers easier to understand and more useful for card matching by
separating credit status from credit-building goals, using FICO score bands,
and aligning spending categories with the transaction types represented by
card rewards.

This document defines product behavior only. Implementation, migrations, and
catalog-data changes require a separate approved task.

## Question model

### Credit status

The survey asks for the user's current credit status. The choices are:

- No credit history / no score — never had a credit card, loan, or other
  account that reports to the credit bureaus.
- First-time or new-to-credit user — recently opened a first credit account,
  or has limited history and may not have a FICO Score yet.
- Poor: 300–579.
- Fair: 580–669.
- Good: 670–739.
- Very good: 740–799.
- Exceptional: 800–850.
- Unsure.

The two beginner choices remain separate for user understanding but use the
same card-matching behavior. Credit compatibility remains a soft ranking
signal: cards outside the selected range remain visible, receive a meaningful
penalty, and are explained as a credit-range mismatch where applicable.

### Primary goal

The survey asks for exactly one primary goal:

- Cash back.
- Travel rewards — earning points or miles for travel.
- Build or rebuild credit — establish or improve credit history.
- Low or no annual fee — minimize recurring card fees.
- Introductory 0% APR — prioritize an introductory period with no interest on
  eligible purchases or transfers.

“Build or rebuild credit” is a goal, not a credit-score range.

### Spending categories

The user may select up to three specific transaction categories:

- Groceries and supermarkets.
- Restaurants, takeout, and delivery.
- Gas stations and EV charging.
- Online shopping.
- Streaming subscriptions.
- Flights.
- Hotels.
- Rental cars.
- Transit and rideshare.

Monthly spending remains required for every selected category and must be
positive and nonzero.

Definitions and examples appear in the existing help button rather than in
the option labels. The help content should explain merchant categorization,
including that issuer rules determine whether a purchase qualifies.

The broad `Travel`, `Shopping`, and `Everyday purchases` survey categories
are retired for new submissions. The former `Everyday purchases` category is
not a meaningful priority signal and should not be reintroduced as a
replacement category.

### Travel-category fallback

Specific travel categories are preferred, but some card sources describe
rewards only as general “travel.” Such a card may appear as a low-confidence
match for a selected travel category, labeled **General travel coverage**.

The explanation must state:

> This card rewards some travel purchases, but the issuer may exclude certain
> travel methods or merchants. Check the card’s terms before applying.

General travel coverage must not be presented as verified coverage for every
travel type. It may cover some or all of flights, hotels, rental cars, or
transit, depending on the issuer's terms.

### Annual fee

The survey asks:

> Would you consider paying an annual fee if the card’s rewards and benefits
> justify the cost?

The choices remain `Yes` and `No`. No third “depends” value is added.

When the answer is `No`, annual-fee cards are excluded from direct matched
results. If no suitable no-fee matches remain, annual-fee cards may appear as
`Broader option` results with an explanation of the tradeoff. A `Yes` answer
does not exclude no-fee cards.

### Extra benefits

Extra benefits remain optional and multi-select. `None in particular` is
mutually exclusive with all other choices.

The options and help definitions are:

- No foreign transaction fee — avoid an additional fee on eligible purchases
  made outside the U.S.
- Airport and travel benefits — perks such as lounge access, travel credits,
  or travel protections.
- Purchase protection — coverage that may protect eligible purchases against
  damage, theft, or other covered events.
- Welcome bonus — an introductory reward earned after meeting stated spending
  requirements.
- Balance-transfer offer — an introductory offer for transferring eligible
  balances, often with a temporary APR or fee.
- None in particular.

“Travel rewards” and “Airport and travel benefits” remain separate: the first
describes earning points or miles, while the second describes travel perks.
Unknown or unverified benefits must not be presented as guaranteed.

### Income

Existing income ranges remain unchanged. Income is collected for future
matching and does not affect current card ranking.

## Matching and results behavior

- Structured, explicit catalog evidence is required for an exact transaction
  category match.
- General descriptions must not be treated as exact evidence for every
  category.
- If no exact category matches are available, retain the existing broader
  results behavior instead of showing an empty result page.
- Broader results must be labeled and explained in the “Why this card”
  section.
- Credit compatibility remains a soft ranking signal, consistent with the
  existing card-ranking design.
- Annual-fee refusal is a direct-result constraint with a broader-result
  fallback, as described above.

## Saved-survey behavior

The revised category vocabulary applies to new or edited survey submissions.
Existing saved surveys using retired categories are not migrated or
preserved for current recommendations.

Outdated saved surveys should be hidden or ignored rather than triggering an
automatic retake. The account or results UI should offer a notice such as:

> Your saved survey uses an older version and is unavailable for current
> recommendations.

The notice may include a link to start a new survey.

## Implementation boundaries

This revision requires coordinated updates to survey configuration, validation,
copy, ranking explanations, catalog category mappings, seed data, and tests.
It must not silently invent card coverage where the catalog lacks explicit
evidence.

Potentially affected persisted values include credit-status slugs, category
slugs, saved survey validation, and account-display behavior. No migration or
remote Supabase change is authorized by this specification alone.

## Acceptance criteria

- The credit question uses the approved FICO ranges and two distinct beginner
  statuses.
- The primary goal question contains exactly one goal, including a separate
  build/rebuild-credit option.
- Users can choose at most three specific transaction categories.
- Category definitions and benefit distinctions are available through help
  content without cluttering the answer labels.
- General travel matches are low-confidence and carry the approved
  disclaimer.
- Annual-fee refusal excludes fee cards from direct matches but permits a
  broader fallback.
- Credit-range mismatch remains visible and affects ranking rather than
  visibility.
- Outdated saved surveys are not automatically migrated or retaken.
- Income, monthly-spend requirements, and optional-benefit selection behavior
  remain as approved above.
