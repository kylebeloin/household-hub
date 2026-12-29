import { addTransitionType, startTransition, type MouseEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { useTheme } from "../../../contexts/theme";
import { UserMenu } from "../../auth/UserMenu";
import {
  CalendarIcon,
  ChoreIcon,
  GroceryIcon,
  HomeIcon,
  TodoIcon,
} from "../../icons";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

const home = { to: "/", label: "Home", Icon: HomeIcon };
const calendar = { to: "/calendar", label: "Calendar", Icon: CalendarIcon };
const todos = { to: "/todos", label: "To-dos", Icon: TodoIcon };
const chores = { to: "/chores", label: "Chores", Icon: ChoreIcon };
const groceries = { to: "/groceries", label: "Groceries", Icon: GroceryIcon };
const classicTabs = [home, calendar, todos, chores, groceries];
const dockTabs = [calendar, groceries, todos];

interface ITabBarProps {
  className?: string;
}

/** The main sections: a bottom bar on phones, a side rail on wider screens. */
export function TabBar({ className }: ITabBarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const dock = useTheme().family === "aurora";
  const tabs = dock ? dockTabs : classicTabs;
  const currentIndex = tabs.findIndex(
    ({ to }) =>
      pathname === to || (to !== "/" && pathname.startsWith(`${to}/`)),
  );

  function navigateToTab(
    event: MouseEvent<HTMLAnchorElement>,
    destination: string,
    destinationIndex: number,
  ) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      (event.currentTarget.target && event.currentTarget.target !== "_self") ||
      event.currentTarget.hasAttribute("download")
    )
      return;

    event.preventDefault();
    startTransition(() => {
      if (currentIndex >= 0 && currentIndex !== destinationIndex) {
        addTransitionType(
          destinationIndex > currentIndex ? "nav-forward" : "nav-back",
        );
      }
      navigate(destination);
    });
  }

  return (
    <nav
      className={classes(styles.tabs, className)}
      aria-label="Main navigation"
    >
      <ul className={styles.list}>
        {tabs.map(({ to, label, Icon }, index) => (
          <li key={to}>
            <NavLink
              className={styles.tab}
              aria-label={label}
              to={to}
              end={to === "/"}
              onClick={(event) => navigateToTab(event, to, index)}
            >
              <span className={styles.icon}>
                <Icon />
              </span>
              <span className={styles.label}>{label}</span>
            </NavLink>
          </li>
        ))}
        {dock && (
          <li>
            <UserMenu
              dockClassName={classes(
                styles.tab,
                currentIndex < 0 && styles.active,
              )}
            />
          </li>
        )}
      </ul>
    </nav>
  );
}
