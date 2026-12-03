import { describe, expect, it } from 'vitest';

import type { SurveySubmission } from '../../lib/config/survey';
import {
  clearSurveyAnswers,
  hasOutdatedSurveyAnswers,
  loadSurveyAnswers,
  saveSurveyAnswers,
  SURVEY_STORAGE_KEY,
} from '../../lib/storage/survey-storage';

const submission: SurveySubmission = {
  accepts_annual_fee: false,
  card_filter_preferences: [{ filter_slug: 'cashback', preference: 'want' }],
  category_monthly_spend: [{ category_slug: 'groceries', monthly_amount: 250 }],
  credit_score_band: 'good',
  extra_benefit_slugs: [],
  income_range: '40001_to_60000',
  primary_goal: 'cash_back',
  priority_category_slugs: ['groceries'],
  user_preferences: {
    accepts_annual_fee: false,
    wants_travel_rewards: false,
  },
  user_filter_preferences: [{ filter_slug: 'cashback', preference: 'want' }],
};

describe('survey storage', () => {
  it('round-trips survey answers with a versioned key', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    };

    expect(saveSurveyAnswers(submission, storage)).toBe(true);
    expect(values.has(SURVEY_STORAGE_KEY)).toBe(true);
    expect(loadSurveyAnswers(storage)).toEqual(submission);
    expect(clearSurveyAnswers(storage)).toBe(true);
    expect(loadSurveyAnswers(storage)).toBeNull();
  });

  it('keeps the app working when storage throws', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };

    expect(saveSurveyAnswers(submission, storage)).toBe(false);
    expect(loadSurveyAnswers(storage)).toBeNull();
    expect(clearSurveyAnswers(storage)).toBe(false);
  });

  it('rejects malformed nested survey values', () => {
    const storage = {
      getItem: () =>
        JSON.stringify({
          ...submission,
          category_monthly_spend: [{ category_slug: 'groceries' }],
        }),
      setItem: () => {},
      removeItem: () => {},
    };

    expect(loadSurveyAnswers(storage)).toBeNull();
  });

  it('rejects unknown filters and category values', () => {
    const storage = {
      getItem: () =>
        JSON.stringify({
          ...submission,
          card_filter_preferences: [
            { filter_slug: 'not-a-real-filter', preference: 'want' },
          ],
        }),
      setItem: () => {},
      removeItem: () => {},
    };

    expect(loadSurveyAnswers(storage)).toBeNull();
  });

  it('recognizes an old survey snapshot without making it available', () => {
    const storage = {
      getItem: () =>
        JSON.stringify({
          ...submission,
          credit_score_band: 'none',
          priority_category_slugs: ['travel'],
        }),
      setItem: () => {},
      removeItem: () => {},
    };

    expect(loadSurveyAnswers(storage)).toBeNull();
    expect(hasOutdatedSurveyAnswers(storage)).toBe(true);
  });

  it.each([
    ['null spending row', { category_monthly_spend: [null] }],
    ['incomplete spending', { category_monthly_spend: [] }],
    [
      'duplicate filters',
      {
        user_filter_preferences: [
          submission.user_filter_preferences[0],
          submission.user_filter_preferences[0],
        ],
      },
    ],
    ['unexpected snapshot fields', { extra: 'not part of the survey' }],
  ])('treats saved answers with %s as unavailable', (_label, patch) => {
    const storage = {
      getItem: () => JSON.stringify({ ...submission, ...patch }),
      setItem: () => {},
      removeItem: () => {},
    };

    expect(loadSurveyAnswers(storage)).toBeNull();
  });
});
