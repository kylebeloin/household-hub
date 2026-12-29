import { useState, type ReactNode } from "react";
import { MoreIcon } from "../../icons";
import { Popover } from "../../overlays";
import { IconButton } from "../IconButton";
import styles from "./styles.module.css";

export interface IRowMenuAction {
  label: string;
  /** An icon from `components/icons`. */
  icon: ReactNode;
  danger?: boolean;
  /** Receives the menu button, to anchor a follow-up popover. */
  onSelect: (anchor: HTMLButtonElement) => void;
}

interface IRowMenuProps {
  /** What the row is, for the button's name and the menu title. */
  title: string;
  actions: IRowMenuAction[];
  disabled?: boolean;
}

/**
 * A row's less frequent actions behind one ⋯ button, so an ordinary tap on a
 * list can never edit or delete. Destructive actions still confirm.
 */
export function RowMenu({ title, actions, disabled }: IRowMenuProps) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  return (
    <>
      <IconButton
        label={`More actions for ${title}`}
        variant="quiet"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreIcon />
      </IconButton>
      <Popover
        open={anchor !== null}
        anchor={anchor}
        onClose={() => setAnchor(null)}
        title={title}
      >
        <ul className={styles.actions}>
          {actions.map((action) => (
            <li key={action.label}>
              <button
                className={action.danger ? styles.danger : styles.action}
                type="button"
                onClick={() => {
                  if (!anchor) return;
                  setAnchor(null);
                  action.onSelect(anchor);
                }}
              >
                <span className={styles.icon}>{action.icon}</span>
                {action.label}
              </button>
            </li>
          ))}
        </ul>
      </Popover>
    </>
  );
}
