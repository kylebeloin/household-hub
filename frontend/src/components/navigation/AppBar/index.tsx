import { UserMenu } from "../../auth/UserMenu";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface IAppBarProps {
  className?: string;
  /** Receives the element that `PageTitle` renders into. */
  titleSlot: (element: HTMLElement | null) => void;
}

export function AppBar({ className, titleSlot }: IAppBarProps) {
  return (
    <header className={classes(styles.bar, className)}>
      <div className={styles.title} ref={titleSlot} />
      <UserMenu />
    </header>
  );
}
