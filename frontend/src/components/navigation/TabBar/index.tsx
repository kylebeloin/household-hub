import { addTransitionType, startTransition, type MouseEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import {
  CalendarIcon,
  ChoreIcon,
  GroceryIcon,
  HomeIcon,
  TodoIcon,
} from "../../icons";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

const tabs = [
  { to: "/", label: "Home", Icon: HomeIcon },
  { to: "/calendar", label: "Calendar", Icon: CalendarIcon },
  { to: "/todos", label: "To-dos", Icon: TodoIcon },
  { to: "/chores", label: "Chores", Icon: ChoreIcon },
  { to: "/groceries", label: "Groceries", Icon: GroceryIcon },
];

interface ITabBarProps {
  className?: string;
}

/** The main sections: a bottom bar on phones, a side rail on wider screens. */
export function TabBar({ className }: ITabBarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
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
      </ul>
    </nav>
  );
}
