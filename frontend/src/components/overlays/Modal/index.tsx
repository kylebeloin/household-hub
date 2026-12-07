import { useEffect, useId, useRef, type ReactNode } from "react";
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
 * sheet. Content only renders while open, so forms start fresh each time.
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

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${size === "wide" ? styles.wide : ""}`}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) onClose();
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
      {open && (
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
