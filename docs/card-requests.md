# Card requests and publishing

Signed-in users request cards at `/account/card-requests` using issuer, card name,
HTTPS application URL, and an optional description. Their history shows pending,
approved, and rejected requests. Admins review at `/admin/card-requests` and can
publish a complete verified card, link an existing active card, or reject with a
note. The profile menu exposes review only to admins.

## Implementation contract

Use existing Supabase Auth and `app_admins`, catalog tables, and server actions.
Submission and review RPCs derive identity from `auth.uid()`. Direct request writes
are revoked. Review locks the request and publishes the card, rewards, filters,
benefits, and decision in a single transaction. A processed request cannot publish
again. RLS limits history to its owner or an admin. Never infer unknown fees as zero.

Users cannot edit/withdraw requests. There are no email notifications, persistent
admin drafts, automatic URL fetching, or general catalog management in this version.
Real cards require manual issuer-source verification. Existing catalog data is preserved; fictional test fixtures remain test-only.

## Operations

Request-history query failures render a notice and reload link within the
history section, keeping the request form accessible. Failed reads are not
shown as empty history. Submission still uses the authenticated RPC and reports
its own errors without clearing the user's input. Missing publishing columns
or RPCs require the reviewed migration; opening the page does not install it.

The forward migration `20261201120000_card_request_publishing.sql` requires team
review before application. Do not apply it remotely except through the protected
migration workflow. Existing pending requests remain reviewable; admins must fill
missing application URLs. Historical reward categories and contact emails remain
stored for compatibility, but new requests do not collect them.

Admin membership is managed by a trusted database operator, never by the app:
`INSERT INTO public.app_admins (user_id) VALUES ('<reviewed-auth-user-uuid>');`
Remove membership by deleting that row. No user is promoted automatically.
Admins must check the issuer's current disclosures, enter actual fees and reward
terms, and confirm verification before publishing. Point values are an explicit
admin estimate in cents per point/mile. Approval records the reviewer and time.

## Verification

Run `npm run verify`, `npm run build`, and `npm run test:e2e` on Node 24/npm 11.
Run `RUN_DATABASE_TESTS=1 npx vitest run tests/unit/card-publishing.integration.test.ts`
for database integration tests. They use a disposable
local database and never apply the draft to the shared stack. Browser coverage
checks submission/history, admin access and decisions, mobile layout, and keyboard
interaction. Deployment and migration application are separate reviewed operations.

Validation on Node 24/npm 11: build, formatting, lint, type checking, unit/component
tests, coverage, and six disposable-database transaction/security tests passed.
Component previews passed Chromium interactions and responsive checks at 320,
768, 1024, and 1440px with mocked actions. The full app browser run passed 25 tests;
the new request flow awaits this migration, and saved-survey persistence awaits
its existing RPC migration. Infrastructure smoke checks require Docker Compose,
which was unavailable in the implementation environment. No shared migrations
were applied.
