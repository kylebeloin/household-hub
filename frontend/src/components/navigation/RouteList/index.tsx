import { NavLink } from "react-router";
import styles from "./styles.module.css";

export interface IRouteListItem {
  to: string;
  title: string;
  description: string;
}

export function RouteList({ routes }: { routes: IRouteListItem[] }) {
  return (
    <ul className={styles.list}>
      {routes.map(({ to, title, description }) => (
        <li key={to} className={styles.item}>
          <NavLink className={styles.link} to={to}>
            {title}
          </NavLink>
          <p className={styles.description}>{description}</p>
        </li>
      ))}
    </ul>
  );
}
