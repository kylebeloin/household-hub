import { PlusIcon } from "../../icons";
import styles from "./styles.module.css";

interface IAddButtonProps {
  /** What it adds, such as "Add a chore"; the button only shows a plus. */
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

/** The page's one add action, floating at the bottom right above the tab bar. */
export function AddButton({ label, onClick, disabled }: IAddButtonProps) {
  return (
    <button
      className={styles.button}
      type="button"
      aria-label={label}
      aria-haspopup="dialog"
      disabled={disabled}
      onClick={onClick}
    >
      <PlusIcon />
    </button>
  );
}
