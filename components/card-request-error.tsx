'use client';
export function CardRequestError({ retry }: { retry: () => void }) {
  return (
    <main className="page-shell narrow-page">
      <h1>Unable to load card requests</h1>
      <p role="alert">Please try again in a moment.</p>
      <button className="primary-action" onClick={retry} type="button">
        Try again
      </button>
    </main>
  );
}
