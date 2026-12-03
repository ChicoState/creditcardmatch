import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

import {
  getOptionalSavedSurveyAnswers,
  getSavedSurveyAnswers,
} from '../../lib/account/data';
import type { SurveySubmission } from '../../lib/config/survey';

const answers: SurveySubmission = {
  accepts_annual_fee: false,
  card_filter_preferences: [],
  category_monthly_spend: [],
  credit_score_band: 'good',
  extra_benefit_slugs: [],
  income_range: '40001_to_60000',
  primary_goal: 'cash_back',
  priority_category_slugs: [],
  user_filter_preferences: [],
  user_preferences: { accepts_annual_fee: false, wants_travel_rewards: false },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mocks.getUser.mockResolvedValue({
    data: { user: { id: 'owner' } },
    error: null,
  });
  mocks.from.mockReturnValue({ select: () => ({ eq: mocks.eq }) });
  mocks.eq.mockReturnValue({ maybeSingle: mocks.maybeSingle });
  mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
});
afterEach(() => vi.restoreAllMocks());

describe.each([
  ['account details', getSavedSurveyAnswers],
  ['survey', getOptionalSavedSurveyAnswers],
] as const)('%s saved-answer loading', (_page, load) => {
  it.each(['42703', 'PGRST204', '42501'])(
    'allows the page to open when reading answers fails with %s',
    async (code) => {
      mocks.maybeSingle.mockResolvedValue({
        data: null,
        error: { code, message: 'Saved survey query failed' },
      });
      await expect(load()).resolves.toBeNull();
    },
  );

  it('still restores valid saved answers and only queries the signed-in owner', async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: {
        survey_answers: answers,
        survey_saved_at: '2026-12-02T12:00:00Z',
      },
      error: null,
    });
    await expect(load()).resolves.toEqual({
      answers,
      savedAt: '2026-12-02T12:00:00Z',
    });
    expect(mocks.eq).toHaveBeenCalledWith('user_id', 'owner');
  });

  it('allows users with no saved answers to open the page', async () => {
    await expect(load()).resolves.toBeNull();
  });

  it('does not preload malformed saved answers', async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: { survey_answers: {} },
      error: null,
    });
    await expect(load()).resolves.toBeNull();
  });

  it('identifies outdated saved answers without migrating or preloading them', async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: {
        survey_answers: { ...answers, credit_score_band: 'none' },
        survey_saved_at: '2026-11-01T12:00:00Z',
      },
      error: null,
    });
    await expect(load()).resolves.toEqual({
      outdated: true,
      savedAt: '2026-11-01T12:00:00Z',
    });
  });
});

it('keeps the survey public without querying personal data for guests', async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  await expect(getOptionalSavedSurveyAnswers()).resolves.toBeNull();
  expect(mocks.from).not.toHaveBeenCalled();
});

it('keeps account saved answers protected by authentication', async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  await expect(getSavedSurveyAnswers()).rejects.toThrow('redirect:/login');
  expect(mocks.from).not.toHaveBeenCalled();
});
