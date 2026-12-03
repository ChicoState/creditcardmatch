import {
  isLegacySurveySubmission,
  isSurveySubmission,
  type SurveySubmission,
} from '../config/survey';

export const SURVEY_STORAGE_KEY = 'ccm:survey:v2';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): unknown;
  removeItem(key: string): unknown;
}

function browserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function saveSurveyAnswers(
  submission: SurveySubmission,
  storage: StorageLike | null = browserStorage(),
): boolean {
  if (!storage) return false;

  try {
    storage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(submission));
    return true;
  } catch {
    return false;
  }
}

export function loadSurveyAnswers(
  storage: StorageLike | null = browserStorage(),
): SurveySubmission | null {
  if (!storage) return null;

  try {
    const storedValue = storage.getItem(SURVEY_STORAGE_KEY);
    if (!storedValue) return null;

    const parsedValue: unknown = JSON.parse(storedValue);
    return isSurveySubmission(parsedValue) ? parsedValue : null;
  } catch {
    return null;
  }
}

export function hasOutdatedSurveyAnswers(
  storage: StorageLike | null = browserStorage(),
): boolean {
  if (!storage) return false;

  try {
    const storedValue = storage.getItem(SURVEY_STORAGE_KEY);
    if (!storedValue) return false;

    const parsedValue: unknown = JSON.parse(storedValue);
    return (
      isLegacySurveySubmission(parsedValue) && !isSurveySubmission(parsedValue)
    );
  } catch {
    return false;
  }
}

export function clearSurveyAnswers(
  storage: StorageLike | null = browserStorage(),
): boolean {
  if (!storage) return false;

  try {
    storage.removeItem(SURVEY_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
