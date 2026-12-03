import { Outlet } from "react-router";
import { Footer } from "../../navigation/Footer";
import { Header } from "../../navigation/Header";
import styles from "./styles.module.css";
import { SkipLink } from "../../navigation/SkipLink";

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
