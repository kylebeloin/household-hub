import { useState } from "react";
import {
  CalendarSource,
  type ICalendar,
  type ICalendarInput,
  type IHouseholdMember,
} from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { Button } from "../../actions/Button";
import { ConfirmDialog } from "../../overlays/ConfirmDialog";
import { withSkeleton } from "../../loading";
import { MemberAvatar } from "../../user/MemberAvatar";
import { CalendarFields, type ICalendarFormInputs } from "../CalendarFields";
import { ReadOnlyMark } from "../ReadOnlyMark";
import { SubscriptionStatus } from "../SubscriptionStatus";
import { CalendarSettingsItemSkeleton } from "./Skeleton";
import styles from "./styles.module.css";

interface ICalendarSettingsItemProps {
  calendar: ICalendar;
  /** `null` for a shared calendar or a former member's. */
  owner: IHouseholdMember | null;
  ownerLabel: string;
  members: IHouseholdMember[];
  /** False for the last calendar: a household always has one. */
  canDelete: boolean;
  busy: boolean;
  onSave: (input: ICalendarInput) => Promise<void>;
  onDelete: () => Promise<string | null>;
}

function CalendarSettingsItemContent({
  calendar,
  owner,
  ownerLabel,
  members,
  canDelete,
  busy,
  onSave,
  onDelete,
}: ICalendarSettingsItemProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const { values, set } = useFormInput<ICalendarFormInputs>({
    name: calendar.name,
    color: calendar.color,
    ownerUserId: calendar.ownerUserId,
  });
  const messages: IFormMessages = {
    success: "Calendar saved.",
    failed: {
      key: `calendar-save-${calendar.id}`,
      message: "Unable to save this calendar. Please try again.",
    },
  };

  async function remove() {
    setDeleteError("");
    const message = await onDelete();
    if (message) setDeleteError(message);
    else setConfirming(false);
  }

  return (
    <li className={styles.item}>
      <p className={styles.summary}>
        <span
          className={styles.swatch}
          style={{ backgroundColor: calendar.color }}
          aria-hidden="true"
        />
        <span className={styles.name}>{calendar.name}</span>
        {calendar.readOnly && <ReadOnlyMark />}
        <MemberAvatar member={owner} label={ownerLabel} />
      </p>
      {calendar.source === CalendarSource.External && (
        <SubscriptionStatus
          calendarId={calendar.id}
          calendarName={calendar.name}
        />
      )}
      <Form
        action={() => onSave({ ...values, name: values.name.trim() })}
        messages={messages}
        validate={() => (values.name.trim() ? null : "Enter a name.")}
        onStale={() => {}}
        disabled={busy}
      >
        <CalendarFields values={values} set={set} members={members} />
        <FormMessages />
        <div className={styles.actions}>
          <SubmitButton label="Save" pendingLabel="Saving…" />
          <Button
            variant="danger-outline"
            type="button"
            disabled={!canDelete}
            aria-label={`Delete ${calendar.name}`}
            onClick={() => setConfirming(true)}
          >
            Delete
          </Button>
        </div>
        {!canDelete && (
          <p className={styles.muted}>
            A household needs at least one calendar, so this one can't be
            deleted.
          </p>
        )}
      </Form>
      <ConfirmDialog
        open={confirming}
        title={`Delete “${calendar.name}”?`}
        message="All of its events are deleted too. This cannot be undone."
        confirmLabel="Delete calendar"
        destructive
        pending={busy}
        error={deleteError}
        onConfirm={remove}
        onCancel={() => {
          setDeleteError("");
          setConfirming(false);
        }}
      />
    </li>
  );
}

export const CalendarSettingsItem = withSkeleton(
  CalendarSettingsItemContent,
  CalendarSettingsItemSkeleton,
  "calendar",
);
