import { SurveyForm } from '../../components/survey-form';
import { getOptionalSavedSurveyAnswers } from '../../lib/account/data';

interface SurveyPageProps {
  searchParams?: Promise<{ review?: string }>;
}

export default async function SurveyPage({
  searchParams,
}: SurveyPageProps = {}) {
  const savedSurvey = await getOptionalSavedSurveyAnswers();
  const params = searchParams ? await searchParams : {};
  return (
    <main className="page-shell survey-page">
      <header className="page-intro">
        <h1>Survey</h1>
        <p>
          Your answers stay in this browser unless you choose to save them after
          signing in.
        </p>
      </header>
      <SurveyForm
        savedSubmission={
          savedSurvey && 'answers' in savedSurvey ? savedSurvey.answers : null
        }
        startAtReview={params.review === '1'}
      />
    </main>
  );
}
