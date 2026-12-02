import { describe, expect, it } from 'vitest';
import {
  parseCardRequest,
  parseCatalogCard,
} from '../../lib/card-requests/validation';
function request() {
  const data = new FormData();
  data.set('card_name', ' New Card ');
  data.set('issuer', ' Issuer ');
  data.set('application_url', 'https://issuer.example/apply');
  return data;
}
describe('card request validation', () => {
  it('accepts a simple request without rewards or email', () => {
    expect(parseCardRequest(request())).toEqual({
      cardName: 'New Card',
      issuer: 'Issuer',
      applicationUrl: 'https://issuer.example/apply',
      comments: null,
    });
  });
  it.each([
    'http://example.com',
    'javascript:alert(1)',
    'https://user:pass@example.com',
    'https://',
    'https://a.example/ bad',
  ])('rejects unsafe application URL %s', (url) => {
    const data = request();
    data.set('application_url', url);
    expect(() => parseCardRequest(data)).toThrow(/HTTPS/);
  });
  it('enforces catalog column lengths', () => {
    const data = request();
    data.set('issuer', 'a'.repeat(51));
    expect(() => parseCardRequest(data)).toThrow(/issuer/i);
  });
  it('requires fees and verification rather than defaulting them', () => {
    expect(() => parseCatalogCard(request(), new Set(), new Set())).toThrow();
  });
});
function card() {
  const form = request();
  for (const [key, value] of Object.entries({
    slug: 'new-card',
    verified: 'on',
    reward_type: 'cashback',
    annual_fee: '0',
    credit_level_required: 'good',
    source_url: 'https://issuer.example/terms',
    reward_rate_1: '3',
  }))
    form.set(key, value);
  return form;
}
describe('catalog editor validation', () => {
  it('preserves unknown optional fees and normalizes rewards and benefits', () => {
    const form = card();
    form.set('benefits', ' Benefit one\n\nBenefit two ');
    form.append('filter_id', '2');
    expect(parseCatalogCard(form, new Set([1]), new Set([2]))).toMatchObject({
      annual_fee: 0,
      monthly_fee: null,
      one_time_fee: null,
      benefits: ['Benefit one', 'Benefit two'],
      filter_ids: [2],
      rewards: [
        { category_id: 1, reward_rate: 3, spend_cap: null, cap_period: null },
      ],
    });
  });
  it.each([
    ['annual_fee', ''],
    ['annual_fee', '-1'],
    ['annual_fee', 'NaN'],
    ['verified', ''],
    ['slug', 'BAD SLUG'],
    ['reward_type', 'unknown'],
    ['credit_level_required', ''],
    ['source_url', 'http://issuer.example'],
    ['reward_rate_1', ''],
    ['spend_cap_1', '100'],
    ['cap_period_1', 'month'],
    ['image_url', 'javascript:alert(1)'],
    ['filter_id', '999'],
  ])('rejects invalid %s = %s', (field, value) => {
    const form = card();
    form.set(field, value);
    expect(() => parseCatalogCard(form, new Set([1]), new Set([2]))).toThrow();
  });
  it('requires positive point values and deposits for secured cards', () => {
    const form = card();
    form.set('reward_type', 'points');
    expect(() => parseCatalogCard(form, new Set([1]), new Set())).toThrow(
      /point/,
    );
    form.set('point_value_cents', '1.5');
    expect(
      parseCatalogCard(form, new Set([1]), new Set()).point_value_cents,
    ).toBe(1.5);
    form.set('is_secured', 'on');
    expect(() => parseCatalogCard(form, new Set([1]), new Set())).toThrow();
  });
  it('accepts a no-rewards card without category rates', () => {
    const form = card();
    form.set('reward_type', 'none');
    form.delete('reward_rate_1');
    expect(parseCatalogCard(form, new Set([1]), new Set()).rewards).toEqual([]);
  });
});
