import { Link, NavLink } from "react-router";
import { EnvironmentService } from "../../../services/environment";
import { UserMenu } from "../../auth/UserMenu";
import styles from "./styles.module.css";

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
          <NavLink className={styles.navLink} to="/household">
            Household
          </NavLink>
          <NavLink className={styles.navLink} to="/calendar">
            Calendar
          </NavLink>
          <NavLink className={styles.navLink} to="/todos">
            To-dos
          </NavLink>
          <NavLink className={styles.navLink} to="/chores">
            Chores
          </NavLink>
          <NavLink className={styles.navLink} to="/groceries">
            Groceries
          </NavLink>
          <NavLink className={styles.navLink} to="/settings">
            Settings
          </NavLink>
          <NavLink className={styles.navLink} to="/kiosk">
            Kiosk
          </NavLink>
          {!EnvironmentService.isProduction() && (
            <NavLink className={styles.navLink} to="/dev">
              Dev
            </NavLink>
          )}
        </nav>
        <UserMenu />
      </div>
    </header>
  );
}
