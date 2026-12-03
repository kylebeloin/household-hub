import { Link, NavLink } from "react-router";
import styles from "./Header.module.css";

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/">
          Household Hub
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <NavLink className={styles.navLink} to="/" end>
            Home
          </NavLink>
          <NavLink className={styles.navLink} to="/kiosk">
            Kiosk
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
