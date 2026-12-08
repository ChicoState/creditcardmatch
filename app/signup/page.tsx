import { AuthForm } from '../../components/auth-form';
import { createAuthServerClient } from '../../lib/auth/server';
import { redirect } from 'next/navigation';

interface SignupPageProps {
  searchParams?: Promise<{ next?: string }>;
}

export default async function SignupPage({
  searchParams,
}: SignupPageProps = {}) {
  const { data } = await (await createAuthServerClient()).auth.getUser();
  if (data.user) redirect('/');
  const params = searchParams ? await searchParams : {};

  return (
    <main className="page-shell auth-page">
      <h1 id="auth-heading">Create account</h1>
      <section aria-labelledby="auth-heading" className="auth-panel">
        <p className="auth-page__intro">
          Choose a username for your CreditCardMatch account.
        </p>
        <p className="auth-page__intro">
          <strong>Temporary limitation: No password recovery.</strong> If you
          forget your password, you will need to create a new account. Your
          saved surveys, bookmarks, and other account data will not transfer to
          the new account. Adding a contact email does not enable password
          recovery.
        </p>
        <AuthForm mode="signup" next={params.next} />
      </section>
    </main>
  );
}
