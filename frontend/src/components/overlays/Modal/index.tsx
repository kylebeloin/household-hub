import {
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

export interface IModalProps {
  open: boolean;
  /** Called for Escape, a backdrop tap and the close button. */
  onClose: () => void;
  title: string;
  /** `wide` fits a full form; phones always get a full-width sheet. */
  size?: "default" | "wide";
  children: ReactNode;
}

/**
 * A modal dialog on the native `<dialog>`: the page behind is inert, Escape
 * closes it and focus returns to what opened it. On phones it is a bottom
 * sheet. Content stays mounted through closing and starts fresh each time.
 */
export function Modal({
  open,
  onClose,
  title,
  size = "default",
  children,
}: IModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [isRendered, setIsRendered] = useState(open);

  if (open && !isRendered) setIsRendered(true);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;

    if (open) {
      if (!element.open) element.showModal();
      return;
    }

    if (!element.open) {
      setIsRendered(false);
      return;
    }

    let cancelled = false;
    const animations = element.getAnimations?.() ?? [];
    void Promise.all(
      animations.map((animation) => animation.finished.catch(() => undefined)),
    ).then(() => {
      if (cancelled) return;
      if (element.open) element.close();
      setIsRendered(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={classes(styles.dialog, size === "wide" && styles.wide)}
      data-closing={!open && isRendered ? "" : undefined}
      aria-labelledby={titleId}
      onClose={(event) => {
        if (event.target === event.currentTarget && open) onClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on its backdrop.
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        // Native Escape handling is not reliable in every engine. Stop here so a
        // dialog stacked inside another closes alone.
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      {isRendered && (
        <div className={styles.surface}>
          <header className={styles.header}>
            <h2 className={styles.title} id={titleId}>
              {title}
            </h2>
            <button
              className={styles.close}
              type="button"
              aria-label="Close"
              onClick={onClose}
            >
              ×
            </button>
          </header>
          <div className={styles.body}>{children}</div>
        </div>
      )}
    </dialog>
  );
}
