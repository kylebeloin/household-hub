import { Outlet } from "react-router";
import { Footer } from "./Footer";
import { Header } from "./Header";
import styles from "./Layout.module.css";
import { SkipLink } from "./SkipLink";

const MAIN_ID = "main";

export function Layout() {
  return (
    <div className={styles.layout}>
      <SkipLink targetId={MAIN_ID} />
      <Header />
      <main id={MAIN_ID} className={styles.main}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
