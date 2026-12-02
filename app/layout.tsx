import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ComparisonProvider } from '../components/comparison-provider';
import { SiteHeader } from '../components/site-header';
import { getCurrentHeaderAccount } from '../lib/auth/server';
import './globals.css';

export const metadata: Metadata = {
  title: 'CreditCardMatch',
  description: 'Find card matches based on what matters to you.',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const account = await getCurrentHeaderAccount();

  return (
    <html lang="en">
      <body>
        <ComparisonProvider>
          <SiteHeader
            isAdmin={account?.isAdmin}
            username={account?.username}
            avatarUrl={account?.avatarUrl}
          />
          {children}
        </ComparisonProvider>
      </body>
    </html>
  );
}
