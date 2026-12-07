import { useState } from "react";
import { Outlet, useMatch } from "react-router";
import {
  AppBar,
  ErrorBanner,
  NotificationToasts,
  PageTitleSlot,
  RequireUser,
  SkipLink,
  TabBar,
} from "../components";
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
        <ErrorBanner />
        <RequireUser>
          <Outlet />
        </RequireUser>
        <NotificationToasts />
      </>
    );
  if (isLogin)
    return (
      <>
        <ErrorBanner />
        <main id={MAIN_ID} className={styles.bare}>
          <Outlet />
        </main>
        <NotificationToasts />
      </>
    );
  return (
    <div className={styles.layout}>
      <SkipLink targetId={MAIN_ID} />
      <AppBar className={styles.bar} titleSlot={setTitleSlot} />
      <div className={styles.alerts}>
        <ErrorBanner />
      </div>
      <PageTitleSlot value={titleSlot}>
        <main id={MAIN_ID} className={styles.main}>
          <RequireUser>
            <Outlet />
          </RequireUser>
        </main>
      </PageTitleSlot>
      <TabBar className={styles.tabs} />
      <NotificationToasts />
    </div>
  );
}
