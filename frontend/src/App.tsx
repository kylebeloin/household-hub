import styles from "./App.module.css";
import { useHealthViewModel } from "./view-models/useHealthViewModel";

function App() {
  const { health, state, refresh } = useHealthViewModel();
  const isKiosk = window.location.pathname.replace(/\/+$/, "") === "/kiosk";

  return (
    <div className={styles.app}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <a className={styles.brand} href="/">
            Household Hub
          </a>
          <nav aria-label="Main navigation">
            <a href="/" aria-current={!isKiosk ? "page" : undefined}>
              Home
            </a>
            <a href="/kiosk" aria-current={isKiosk ? "page" : undefined}>
              Kiosk
            </a>
          </nav>
        </div>
      </header>
      <main id="main" className={styles.main}>
        <p className={styles.eyebrow}>Household Hub</p>
        {isKiosk ? (
          <>
            <h1>Kiosk</h1>
            <p className={styles.intro}>
              A shared display for your household is coming soon.
            </p>
          </>
        ) : (
          <>
            <h1>Welcome home.</h1>
            <p className={styles.intro}>
              A shared space for your household, all in one place.
            </p>
          </>
        )}
        <section className={styles.card} aria-labelledby="health-heading">
          <div className={styles.cardHeader}>
            <h2 id="health-heading">System status</h2>
            <button
              type="button"
              onClick={refresh}
              disabled={state === "loading"}
            >
              Refresh
            </button>
          </div>
          <div role="status" aria-live="polite">
            {state === "loading" && <p>Checking connection…</p>}
            {state === "error" && (
              <p>Unable to check system status. Please try again.</p>
            )}
            {state === "success" && health && (
              <dl className={styles.statusList}>
                <div>
                  <dt>Service</dt>
                  <dd>{health.status === "ok" ? "Operational" : "Error"}</dd>
                </div>
                <div>
                  <dt>Database</dt>
                  <dd>{health.database === "ok" ? "Operational" : "Error"}</dd>
                </div>
              </dl>
            )}
          </div>
        </section>
      </main>
      <footer className={styles.footer}>Household Hub</footer>
    </div>
  );
}

export default App;
