import { useId } from "react";
import type { IHouseholdMember } from "../../../models";
import {
  EditScope,
  type IEventDraft,
  type useEventFormViewModel,
} from "../../../view-models/calendar";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { useNotifyError } from "../../notifications";
import { RecurrenceFields } from "../RecurrenceFields";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "event-save-failed",
    message: "Unable to save this event. Please try again.",
  },
  stale: {
    key: "event-household-changed",
    message: "Your household changed, so this event was not saved.",
  },
};

const scopeLabels: Record<EditScope, string> = {
  [EditScope.This]: "This event",
  [EditScope.Following]: "This and following events",
  [EditScope.All]: "All events",
};

const deletePrompts: Record<EditScope, string> = {
  [EditScope.This]: "Delete this occurrence?",
  [EditScope.Following]: "Delete this and all following occurrences?",
  [EditScope.All]: "Delete this event?",
};

interface IEventFormProps {
  vm: ReturnType<typeof useEventFormViewModel>;
  members: IHouseholdMember[];
  onClose: () => void;
}

export function EventForm({ vm, members, onClose }: IEventFormProps) {
  const id = useId();
  const notifyError = useNotifyError();
  const { values, bind, set } = useFormInput<IEventDraft>(vm.initial);
  const locked = vm.seriesFieldsLocked;

  async function remove() {
    if (!window.confirm(deletePrompts[vm.scope])) return;
    const message = await vm.remove();
    if (message) notifyError("event-delete-failed", message);
    else onClose();
  }

  return (
    <Form
      action={() => vm.save(values)}
      messages={messages}
      onSuccess={onClose}
      // The store reloads the household, so the form can be used again straight away.
      onStale={() => {}}
      disabled={vm.isDeleting}
    >
      {vm.isRecurring && (
        <fieldset className={styles.group}>
          <legend className={styles.legend}>Change</legend>
          <div className={styles.choices}>
            {Object.values(EditScope).map((scope) => (
              <label className={styles.choice} key={scope}>
                <input
                  type="radio"
                  name={`${id}-scope`}
                  checked={vm.scope === scope}
                  onChange={() => vm.setScope(scope)}
                />
                {scopeLabels[scope]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <TextField label="Title" required maxLength={200} {...bind("title")} />
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-calendar`}>
          Calendar
        </label>
        <select
          className={styles.control}
          id={`${id}-calendar`}
          disabled={locked}
          {...bind("calendarId")}
        >
          {vm.writableCalendars.map((calendar) => (
            <option key={calendar.id} value={calendar.id}>
              {calendar.name}
            </option>
          ))}
        </select>
      </div>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={values.allDay}
          disabled={locked}
          onChange={(event) => set("allDay", event.target.checked)}
        />
        All day
      </label>
      <div className={styles.row}>
        <TextField
          label="Start date"
          type="date"
          required
          {...bind("startDate")}
        />
        {!values.allDay && (
          <TextField
            label="Start time"
            type="time"
            required
            {...bind("startTime")}
          />
        )}
      </div>
      <div className={styles.row}>
        <TextField label="End date" type="date" required {...bind("endDate")} />
        {!values.allDay && (
          <TextField
            label="End time"
            type="time"
            required
            {...bind("endTime")}
          />
        )}
      </div>
      {vm.zoneNote && <p className={styles.note}>{vm.zoneNote}</p>}
      <TextField label="Location" maxLength={500} {...bind("location")} />
      <RecurrenceFields
        values={values}
        set={set}
        choices={vm.repeatChoices(values.startDate)}
        disabled={locked}
      />
      <fieldset className={styles.group} disabled={locked}>
        <legend className={styles.legend}>Attendees</legend>
        <div className={styles.choices}>
          {members.map((member) => (
            <label className={styles.choice} key={member.id}>
              <input
                type="checkbox"
                checked={values.attendeeUserIds.includes(member.id)}
                onChange={(event) =>
                  set(
                    "attendeeUserIds",
                    event.target.checked
                      ? [...values.attendeeUserIds, member.id]
                      : values.attendeeUserIds.filter(
                          (userId) => userId !== member.id,
                        ),
                  )
                }
              />
              {member.displayName}
            </label>
          ))}
        </div>
      </fieldset>
      {locked && (
        <p className={styles.note}>
          Calendar, all-day, repeat and attendees apply to the whole series.
          Choose “All events” to change them.
        </p>
      )}
      {vm.isRecurring && vm.scope === EditScope.All && (
        <p className={styles.note}>
          Changing the times or repeat of the series discards changes made to
          single occurrences.
        </p>
      )}
      <FormMessages />
      <div className={styles.actions}>
        <SubmitButton
          label={vm.isNew ? "Add event" : "Save"}
          pendingLabel="Saving…"
        />
        <button className={styles.secondary} type="button" onClick={onClose}>
          Cancel
        </button>
        {!vm.isNew && (
          <button
            className={styles.danger}
            type="button"
            disabled={vm.isDeleting}
            onClick={remove}
          >
            Delete
          </button>
        )}
      </div>
    </Form>
  );
}
