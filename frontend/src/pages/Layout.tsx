import { useState } from "react";
import { useMatch } from "react-router";
import { RequireUser } from "../components/auth/AuthenticatedRoute";
import { AppBar } from "../components/navigation/AppBar";
import { PageOutlet } from "../components/navigation/PageOutlet";
import { PageTitleSlot } from "../components/navigation/PageTitle/PageTitleSlot";
import { SkipLink } from "../components/navigation/SkipLink";
import { TabBar } from "../components/navigation/TabBar";
import { ErrorBanner, NotificationToasts } from "../components/notifications";
import { OfflineBanner } from "../components/offline/OfflineBanner";
import styles from "./styles.module.css";

const MAIN_ID = "main";

export function Layout() {
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null);
  // The kiosk fills the screen and sign-in has nowhere to go yet, so neither has the app frame.
  const isKiosk = useMatch("/kiosk/*");
  const isLogin = useMatch("/login");
  if (isKiosk)
    return (
      <>
        <OfflineBanner />
        <ErrorBanner />
        <RequireUser>
          <PageOutlet />
        </RequireUser>
        <NotificationToasts />
      </>
    );
  if (isLogin)
    return (
      <>
        <OfflineBanner />
        <ErrorBanner />
        <main id={MAIN_ID} className={styles.bare}>
          <PageOutlet />
        </main>
        <NotificationToasts />
      </>
    );
  return (
    <div className={styles.layout}>
      <SkipLink targetId={MAIN_ID} />
      <AppBar className={styles.bar} titleSlot={setTitleSlot} />
      <div className={styles.alerts}>
        <OfflineBanner />
        <ErrorBanner />
      </div>
      <PageTitleSlot value={titleSlot}>
        <main id={MAIN_ID} className={styles.main}>
          <RequireUser>
            <PageOutlet />
          </RequireUser>
        </main>
      </PageTitleSlot>
      <TabBar className={styles.tabs} />
      <NotificationToasts />
    </div>
  );
}
