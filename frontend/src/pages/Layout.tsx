import { Outlet, useMatch } from "react-router";
import {
  ErrorBanner,
  Footer,
  Header,
  NotificationToasts,
  RequireUser,
  SkipLink,
} from "../components";
import styles from "./styles.module.css";

const MAIN_ID = "main";

export function Layout() {
  // The kiosk fills the screen, so it has no site header or footer.
  const isKiosk = useMatch("/kiosk/*");
  if (isKiosk)
    return (
      <>
        <ErrorBanner />
        <RequireUser>
          <Outlet />
        </RequireUser>
        <NotificationToasts />
      </>
    );
  return (
    <div className={styles.layout}>
      <SkipLink targetId={MAIN_ID} />
      <ErrorBanner />
      <Header />
      <main id={MAIN_ID} className={styles.main}>
        <RequireUser>
          <Outlet />
        </RequireUser>
      </main>
      <Footer />
      <NotificationToasts />
    </div>
  );
}
