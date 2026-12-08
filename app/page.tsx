import Link from 'next/link';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  return (
    <main className={`page-shell ${styles.landingPage}`}>
      <section className={styles.landingHero} aria-labelledby="landing-heading">
        <h1 className={styles.landingHeading}>
          Find the card that&apos;s right for you!
        </h1>
        <div className={styles.landingChoices}>
          <section className={styles.landingColumn}>
            <h2>Popular Categories</h2>
            <div className={styles.popularCategoryButtons}>
              <Link
                className="primary-action"
                href="/results?filters=popular-cards"
              >
                Popular cards
              </Link>
              <Link
                className="primary-action"
                href="/results?filters=travel-focus"
              >
                Travel cards
              </Link>
              <Link
                className="primary-action"
                href="/results?filters=gas-focus"
              >
                Gas cards
              </Link>
              <Link className="primary-action" href="/results?filters=cashback">
                Cashback cards
              </Link>
            </div>
          </section>

          <section className={styles.landingColumn}>
            <h2>Want personalized recommendations?</h2>
            <Link className="primary-action" href="/survey">
              Survey
            </Link>
          </section>

          <section className={styles.landingColumn}>
            <h2>Browse our entire card catalog!</h2>
            <Link className="primary-action" href="/results">
              See card catalog
            </Link>
          </section>
        </div>

        <div className={styles.landingLinks}>
          <Link className="text-link" href="/learn">
            Credit Card FAQ
          </Link>
          <Link className="text-link" href="/legal">
            Legal
          </Link>
        </div>
      </section>
    </main>
  );
}
