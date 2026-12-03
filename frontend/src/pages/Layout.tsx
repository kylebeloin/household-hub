import { Outlet } from "react-router";
import {
  ErrorBanner,
  Footer,
  Header,
  NotificationToasts,
  SkipLink,
} from "../components";
import styles from "./styles.module.css";

const MAIN_ID = "main";

export function Layout() {
  return (
    <div className={styles.layout}>
      <SkipLink targetId={MAIN_ID} />
      <ErrorBanner />
      <Header />
      <main id={MAIN_ID} className={styles.main}>
        <Outlet />
      </main>
      <Footer />
      <NotificationToasts />
    </div>
  );
}
