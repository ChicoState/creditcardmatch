import { AccountRoster } from '../../../components/account-roster';
import { getCurrentCardsPageData } from '../../../lib/account/data';

export default async function CurrentCardsPage() {
  const account = await getCurrentCardsPageData();

  return (
    <main className="page-shell current-cards-page">
      <h1>Owned Cards</h1>
      <AccountRoster
        initialRoster={account.roster}
        availableCards={account.availableCards}
        rewardCategories={account.rewardCategories}
      />
    </main>
  );
}
