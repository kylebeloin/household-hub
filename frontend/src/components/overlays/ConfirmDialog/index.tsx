import type { ReactNode } from "react";
import { Button } from "../../actions/Button";
import { Modal } from "../Modal";
import styles from "./styles.module.css";

interface IConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  /** Styles the confirm button as a destructive action. */
  destructive?: boolean;
  /** Disables both buttons while the confirmed action runs. */
  pending?: boolean;
  /** Shown inside the dialog, which covers page notifications. */
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before an action that cannot be undone; use instead of `window.confirm`. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  destructive = false,
  pending = false,
  error = "",
  onConfirm,
  onCancel,
}: IConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <div className={styles.message}>{message}</div>
      <p className={styles.error} role="alert">
        {error}
      </p>
      <div className={styles.actions}>
        <Button
          className={styles.cancel}
          type="button"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          className={styles.confirm}
          variant={destructive ? "danger" : "primary"}
          type="button"
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? "Working…" : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
