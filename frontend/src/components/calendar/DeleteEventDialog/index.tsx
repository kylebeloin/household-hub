import { useId } from "react";
import type { CalendarEventOccurrence } from "../../../models";
import {
  EditScope,
  useDeleteEventViewModel,
} from "../../../view-models/calendar";
import { ConfirmDialog } from "../../overlays/ConfirmDialog";
import styles from "./styles.module.css";

const scopeLabels: Record<EditScope, string> = {
  [EditScope.This]: "This event",
  [EditScope.Following]: "This and following events",
  [EditScope.All]: "All events",
};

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
  const id = useId();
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
            <fieldset className={styles.scopes}>
              <legend className={styles.legend}>Delete</legend>
              {Object.values(EditScope).map((scope) => (
                <label className={styles.scope} key={scope}>
                  <input
                    type="radio"
                    name={`${id}-scope`}
                    checked={vm.scope === scope}
                    onChange={() => vm.setScope(scope)}
                  />
                  {scopeLabels[scope]}
                </label>
              ))}
            </fieldset>
          )}
        </>
      }
    />
  );
}
