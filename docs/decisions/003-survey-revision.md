# ADR-003: Align survey categories and credit status with card coverage

## Status

Accepted

## Date

2026-12-02

## Context

The production survey uses broad and overlapping labels such as `Travel`,
`Shopping`, and `Everyday purchases`. Its credit question combines a goal
(`Building/no score yet`) with score bands, and its result explanations do not
adequately distinguish exact category coverage from broad issuer language.
These choices make it difficult for users to understand why a card appears and
make future catalog expansion harder to reason about.

The survey review also confirmed that existing saved answers use an older
category vocabulary. Automatically translating those answers would require
guessing how broad historical categories map to the new transaction types.

## Decision

Revise the survey around three principles:

1. Collect current credit status separately from the primary goal, using FICO
   ranges plus explicit no-score and new-to-credit choices.
2. Use specific transaction categories—such as flights, hotels, online
   shopping, and streaming—with a three-category maximum and help-button
   definitions.
3. Treat broad issuer “travel” language as low-confidence general travel
   coverage, not as proof that every travel subtype is covered.

Credit compatibility remains a soft ranking signal. Annual-fee refusal is the
exception: fee cards are excluded from direct matches but may appear as
broader fallback options when no suitable no-fee cards remain.

Existing saved surveys using retired categories are ignored or hidden without
automatic migration or retake. The UI may explain that the saved survey is
outdated and link to a new survey.

## Alternatives considered

### Keep broad spending categories

Rejected: broad labels do not align clearly with the transaction types card
issuers describe, and users cannot tell why a card covers a selected category.

### Treat general travel as every travel subtype

Rejected: issuer definitions vary. This would overstate coverage for flights,
hotels, rental cars, or transit.

### Migrate old saved categories automatically

Rejected: mappings such as old `Travel` or `Everyday purchases` are ambiguous.
The product will avoid silently changing a user's saved intent.

### Make credit compatibility a hard filter

Rejected: users should be able to explore cards outside their stated range;
the existing soft-ranking behavior is retained.

## Consequences

- Survey configuration, validation, ranking explanations, and tests must be
  updated together.
- Catalog data needs explicit mappings for new travel and transaction types;
  broad source language may produce only low-confidence matches.
- Existing saved surveys may become unavailable until the user completes a new
  survey.
- No database migration or remote Supabase update follows from this ADR alone.
- The existing broader-option fallback remains important for both category and
  annual-fee constraints.

## References

- [Survey Revision Specification](../survey-revision-spec.md)
- [Card ranking system](../card-ranking.md)
- [Production survey implementation specification](../survey-implementation-spec.md)
