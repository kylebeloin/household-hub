import type { CalendarEventOccurrence } from "../../../models";
import { useDeleteEventViewModel } from "../../../view-models/calendar";
import { ConfirmDialog } from "../../overlays/ConfirmDialog";
import { EventScope } from "../EventScope";
import styles from "./styles.module.css";

interface IDeleteEventDialogProps {
  occurrence: CalendarEventOccurrence;
  onDone: () => void;
  onCancel: () => void;
}

/** Confirms deleting an event; a recurring one asks which occurrences. */
export function DeleteEventDialog({
  occurrence,
  onDone,
  onCancel,
}: IDeleteEventDialogProps) {
  const vm = useDeleteEventViewModel(occurrence);
  return (
    <ConfirmDialog
      open
      title={vm.prompt}
      confirmLabel="Delete"
      destructive
      pending={vm.isPending}
      error={vm.error}
      onCancel={onCancel}
      onConfirm={async () => {
        if (await vm.remove()) onDone();
      }}
      message={
        <>
          <p className={styles.name}>{vm.title}</p>
          {vm.isRecurring && (
            <EventScope
              label="Delete"
              value={vm.scope}
              onChange={vm.setScope}
            />
          )}
        </>
      }
    />
  );
}
