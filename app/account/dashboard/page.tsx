import { AccountDashboard } from '../../../components/account-dashboard';
import { getAccountDashboardData } from '../../../lib/account/data';
import '../account.css';

export default async function AccountDashboardPage() {
  const account = await getAccountDashboardData();

  return (
    <main className="page-shell dashboard-page">
      <h1>Rewards dashboard</h1>
      <p className="account-intro">
        See where each card earns the most, adjust your spending assumptions,
        and estimate your yearly rewards.
      </p>
      <AccountDashboard
        availableCards={account.availableCards}
        initialRoster={account.roster}
        initialSpend={account.spend}
        storageKey={`ccm:dashboard:settings:${account.userId}`}
      />
    </main>
  );
}
