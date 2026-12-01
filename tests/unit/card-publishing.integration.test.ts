// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  asUser,
  createDatabase,
  createUser,
  dropDatabase,
  literal,
  sql,
} from '../helpers/card-test-database';
const call = (
  id: number,
  decision: string,
  card: unknown = null,
  existing: number | null = null,
  note: string | null = null,
) =>
  `SELECT public.review_card_request(${id},${literal(decision)},${card ? literal(JSON.stringify(card)) + '::jsonb' : 'NULL'},${existing ?? 'NULL'},${note ? literal(note) : 'NULL'});`;
function payload(slug: string) {
  return {
    issuer: 'Issuer',
    card_name: 'New card',
    slug,
    apply_url: 'https://issuer.example/apply',
    source_url: 'https://issuer.example/terms',
    annual_fee: 0,
    reward_type: 'cashback',
    credit_level_required: 'good',
    verified: true,
    rewards: [{ category_id: 1, reward_rate: 2 }],
    filter_ids: [1],
    benefits: ['Example benefit'],
  };
}
describe.runIf(process.env.RUN_DATABASE_TESTS === '1')(
  'card publishing transactions',
  { timeout: 30000 },
  () => {
    let user: string, other: string, admin: string, request: number;
    let created = false;
    beforeAll(async () => {
      await createDatabase();
      created = true;
    }, 60000);
    afterAll(async () => {
      if (created) await dropDatabase();
    }, 30000);
    beforeEach(async () => {
      user = await createUser();
      other = await createUser();
      admin = await createUser();
      await sql(
        `INSERT INTO public.app_admins(user_id) VALUES(${literal(admin)});`,
      );
      request = Number(
        (
          await asUser(
            user,
            "SELECT public.submit_card_request('New card','Issuer','https://issuer.example/apply',NULL);",
          )
        )
          .trim()
          .split('\n')
          .at(-1),
      );
    });
    it('derives ownership and isolates history; denies forged writes and role escalation', async () => {
      expect(
        (
          await asUser(
            other,
            `SELECT count(*) FROM public.card_requests WHERE request_id=${request};`,
          )
        )
          .trim()
          .split('\n')
          .at(-1),
      ).toBe('0');
      expect(
        (
          await asUser(
            user,
            `SELECT user_id FROM public.card_requests WHERE request_id=${request};`,
          )
        )
          .trim()
          .split('\n')
          .at(-1),
      ).toBe(user);
      for (const query of [
        call(request, 'reject', null, null, 'No'),
        'TRUNCATE public.card_requests;',
        'TRUNCATE public.app_admins CASCADE;',
        `UPDATE public.card_requests SET status='approved' WHERE request_id=${request};`,
        `INSERT INTO public.card_requests(user_id,card_name,issuer,status) VALUES(${literal(other)},'Forged','Issuer','approved');`,
        `INSERT INTO public.app_admins(user_id) VALUES(${literal(user)});`,
      ])
        await expect(asUser(user, query)).rejects.toThrow(
          /permission denied|Admin access required|row-level security/,
        );
      await expect(
        sql(
          "SET ROLE anon; SELECT public.submit_card_request('X','Y','https://issuer.example',NULL);",
        ),
      ).rejects.toThrow(/permission denied/);
      await expect(
        asUser(
          user,
          "SELECT public.submit_card_request('X','Y','https://user:pass@issuer.example',NULL);",
        ),
      ).rejects.toThrow(/Invalid card request/);
    });
    it('publishes a complete card exactly once and records the reviewer', async () => {
      const slug = `published-${request}`;
      await asUser(admin, call(request, 'publish', payload(slug)));
      const result = JSON.parse(
        (
          await sql(
            `SELECT to_jsonb(r) FROM public.card_requests r WHERE request_id=${request};`,
          )
        ).trim(),
      );
      expect(result).toMatchObject({ status: 'approved', reviewed_by: admin });
      expect(result.published_card_id).toBeGreaterThan(0);
      const cardId = result.published_card_id;
      expect(
        (
          await sql(
            `SELECT is_active AND is_verified FROM public.credit_cards WHERE card_id=${cardId};`,
          )
        ).trim(),
      ).toBe('t');
      for (const table of ['card_rewards', 'card_filters', 'card_benefits'])
        expect(
          (
            await sql(
              `SELECT count(*) FROM public.${table} WHERE card_id=${cardId};`,
            )
          ).trim(),
        ).toBe('1');
      await expect(
        asUser(admin, call(request, 'publish', payload(slug))),
      ).rejects.toThrow(/already reviewed/);
    });
    it('rolls back the entire publication on a child record failure', async () => {
      const slug = `rollback-${request}`;
      await expect(
        asUser(
          admin,
          call(request, 'publish', {
            ...payload(slug),
            filter_ids: [99999999],
          }),
        ),
      ).rejects.toThrow(/foreign key/);
      expect(
        (
          await sql(
            `SELECT count(*) FROM public.credit_cards WHERE slug=${literal(slug)};`,
          )
        ).trim(),
      ).toBe('0');
      expect(
        (
          await sql(
            `SELECT status FROM public.card_requests WHERE request_id=${request};`,
          )
        ).trim(),
      ).toBe('pending');
    });
    it('requires verification and rejects invalid catalog fields even through direct RPC calls', async () => {
      for (const change of [
        { verified: false },
        { annual_fee: null },
        { source_url: 'javascript:alert(1)' },
        { rewards: [] },
        { credit_level_required: 'invented' },
      ])
        await expect(
          asUser(
            admin,
            call(request, 'publish', {
              ...payload(`invalid-${request}`),
              ...change,
            }),
          ),
        ).rejects.toThrow();
    });
    it('links existing cards without inserting duplicates and requires rejection notes', async () => {
      await expect(asUser(admin, call(request, 'reject'))).rejects.toThrow(
        /note required/,
      );
      await asUser(
        admin,
        call(request, 'reject', null, null, 'Already available.'),
      );
      expect(
        (
          await sql(
            `SELECT decision_note FROM public.card_requests WHERE request_id=${request};`,
          )
        ).trim(),
      ).toBe('Already available.');
      const next = Number(
        (
          await asUser(
            user,
            "SELECT public.submit_card_request('Duplicate','Issuer','https://issuer.example',NULL);",
          )
        )
          .trim()
          .split('\n')
          .at(-1),
      );
      const existing = Number(
        (
          await sql(
            "INSERT INTO public.credit_cards(issuer,card_name,slug) VALUES ('Issuer','Existing','existing-link') RETURNING card_id;",
          )
        ).trim(),
      );
      const before = await sql('SELECT count(*) FROM public.credit_cards;');
      await asUser(admin, call(next, 'link', null, existing));
      expect(await sql('SELECT count(*) FROM public.credit_cards;')).toBe(
        before,
      );
      expect(
        (
          await sql(
            `SELECT published_card_id FROM public.card_requests WHERE request_id=${next};`,
          )
        ).trim(),
      ).toBe(String(existing));
    });
    it('serializes concurrent admin decisions', async () => {
      const results = await Promise.allSettled([
        asUser(admin, call(request, 'publish', payload(`race-a-${request}`))),
        asUser(admin, call(request, 'publish', payload(`race-b-${request}`))),
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        (
          await sql(
            `SELECT count(*) FROM public.credit_cards WHERE slug IN ('race-a-${request}','race-b-${request}');`,
          )
        ).trim(),
      ).toBe('1');
    });
  },
);
