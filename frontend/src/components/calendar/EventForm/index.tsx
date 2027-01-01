import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import type { IHouseholdMember } from "../../../models";
import {
  EditScope,
  RepeatOption,
  type IEventDraft,
  type useEventFormViewModel,
} from "../../../view-models/calendar";
import { useFormInput } from "../../../view-models/useFormInput";
import { Button } from "../../actions/Button";
import { DateTimeInput } from "../../forms/DateTimeInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { Switch } from "../../forms/Switch";
import { TextField } from "../../forms/TextField";
import {
  CalendarIcon,
  ClockIcon,
  LocationIcon,
  RepeatIcon,
  UsersIcon,
} from "../../icons";
import { MemberChip } from "../../user/MemberChip";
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

interface IEventFormProps {
  vm: ReturnType<typeof useEventFormViewModel>;
  members: IHouseholdMember[];
  onClose: () => void;
  /** Asks to delete the occurrence being edited; absent for a new event. */
  onDelete?: () => void;
}

export function EventForm({ vm, members, onClose, onDelete }: IEventFormProps) {
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const { values, bind, set, patch } = useFormInput<IEventDraft>(vm.initial);
  const locked = vm.seriesFieldsLocked;
  const selectedCalendar = vm.writableCalendars.find(
    (calendar) => calendar.id === values.calendarId,
  );
  const repeats = values.repeat !== RepeatOption.None;
  const [lastRepeat, setLastRepeat] = useState<RepeatOption>(
    repeats ? values.repeat : RepeatOption.Daily,
  );
  const repeatChoices = vm
    .repeatChoices(values.startDate)
    .filter((choice) => choice.value !== RepeatOption.None);

  useEffect(() => {
    if (vm.isNew) titleRef.current?.focus();
  }, [vm.isNew]);

  function bindInterval(name: Parameters<typeof vm.changeInterval>[1]) {
    return {
      ...bind(name),
      onChange: (event: ChangeEvent<HTMLInputElement>) =>
        patch(vm.changeInterval(values, name, event.target.value)),
    };
  }

  function bindDateTime(endpoint: "start" | "end") {
    const dateField = endpoint === "start" ? "startDate" : "endDate";
    const timeField = endpoint === "start" ? "startTime" : "endTime";
    return {
      value:
        values[dateField] && values[timeField]
          ? `${values[dateField]}T${values[timeField]}`
          : "",
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const [date = "", time = ""] = event.target.value.split("T");
        patch((draft) => ({
          [dateField]: date,
          ...vm.changeInterval(
            { ...draft, [dateField]: date },
            timeField,
            time,
          ),
        }));
      },
    };
  }

  return (
    <Form
      action={() => vm.save(values)}
      messages={messages}
      onSuccess={onClose}
      // The store reloads the household, so the form can be used again straight away.
      onStale={() => {}}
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
      <TextField
        ref={titleRef}
        label="Title"
        labelClassName={styles.titleLabel}
        inputClassName={styles.titleInput}
        placeholder="Event title"
        required
        maxLength={200}
        {...bind("title")}
      />
      <FormGroup>
        <FormRow icon={<ClockIcon />}>
          <Switch
            label="All day"
            checked={values.allDay}
            disabled={locked}
            onChange={(event) => set("allDay", event.target.checked)}
          />
        </FormRow>
        <FormRow>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-start`}>
              Starts
            </label>
            <DateTimeInput
              id={`${id}-start`}
              type={values.allDay ? "date" : "datetime-local"}
              required
              {...(values.allDay
                ? bindInterval("startDate")
                : bindDateTime("start"))}
            />
          </div>
        </FormRow>
        <FormRow>
          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-end`}>
              Ends
            </label>
            <DateTimeInput
              id={`${id}-end`}
              type={values.allDay ? "date" : "datetime-local"}
              required
              {...(values.allDay
                ? bindInterval("endDate")
                : bindDateTime("end"))}
            />
          </div>
        </FormRow>
      </FormGroup>
      {vm.zoneNote && <p className={styles.note}>{vm.zoneNote}</p>}
      <FormGroup>
        <FormRow icon={<RepeatIcon />}>
          <Switch
            label="Repeats"
            checked={repeats}
            disabled={locked}
            onChange={(event) => {
              if (!event.target.checked) setLastRepeat(values.repeat);
              set(
                "repeat",
                event.target.checked ? lastRepeat : RepeatOption.None,
              );
            }}
          />
        </FormRow>
        {repeats && (
          <FormRow>
            <RecurrenceFields
              values={values}
              patch={patch}
              choices={repeatChoices}
              disabled={locked}
            />
          </FormRow>
        )}
        <FormRow icon={<CalendarIcon />}>
          <div className={styles.calendarField}>
            <label className={styles.label} htmlFor={`${id}-calendar`}>
              Calendar
            </label>
            <div className={styles.calendarControl}>
              {selectedCalendar && (
                <span
                  className={styles.calendarSwatch}
                  style={{ backgroundColor: selectedCalendar.color }}
                  aria-hidden="true"
                />
              )}
              <select
                className={styles.calendarSelect}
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
          </div>
        </FormRow>
      </FormGroup>
      <FormGroup>
        <FormRow icon={<UsersIcon />}>
          <fieldset className={styles.attendees} disabled={locked}>
            <legend className={styles.titleLabel}>For</legend>
            <div className={styles.attendeeField}>
              <span className={styles.label} aria-hidden="true">
                For
              </span>
              <div className={styles.attendeeChoices}>
                {members.map((member) => (
                  <MemberChip
                    key={member.id}
                    member={member}
                    checked={values.attendeeUserIds.includes(member.id)}
                    onChange={(checked) =>
                      set(
                        "attendeeUserIds",
                        checked
                          ? [...values.attendeeUserIds, member.id]
                          : values.attendeeUserIds.filter(
                              (userId) => userId !== member.id,
                            ),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          </fieldset>
        </FormRow>
        <FormRow icon={<LocationIcon />}>
          <TextField label="Location" maxLength={500} {...bind("location")} />
        </FormRow>
      </FormGroup>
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
        <SubmitButton label="Save" pendingLabel="Saving…" />
        {onDelete && (
          <Button
            className={styles.danger}
            variant="danger-quiet"
            type="button"
            onClick={onDelete}
          >
            Delete
          </Button>
        )}
      </div>
    </Form>
  );
}
