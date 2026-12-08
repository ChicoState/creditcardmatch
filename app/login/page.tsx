import { AuthForm } from '../../components/auth-form';
import { createAuthServerClient } from '../../lib/auth/server';
import { redirect } from 'next/navigation';

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { data } = await (await createAuthServerClient()).auth.getUser();
  if (data.user) redirect('/');
  const { next } = await searchParams;

  return (
    <main className="page-shell auth-page">
      <h1 id="auth-heading">Login</h1>
      <section aria-labelledby="auth-heading" className="auth-panel">
        <p className="auth-page__intro">
          Use your username and password to continue.
        </p>
        <AuthForm mode="login" next={next} />
      </section>
    </main>
  );
}
