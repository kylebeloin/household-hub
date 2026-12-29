import { UserMenu } from "../../auth/UserMenu";
import { useTheme } from "../../../contexts/theme";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

interface IAppBarProps {
  className?: string;
  /** Receives the element that `PageTitle` renders into. */
  titleSlot: (element: HTMLElement | null) => void;
}

export function AppBar({ className, titleSlot }: IAppBarProps) {
  const { family } = useTheme();
  return (
    <header className={classes(styles.bar, className)}>
      <div className={styles.title} ref={titleSlot} />
      {family !== "aurora" && <UserMenu />}
    </header>
  );
}
