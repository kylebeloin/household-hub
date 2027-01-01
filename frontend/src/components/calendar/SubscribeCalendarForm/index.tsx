import { useId } from "react";
import { useSubscribeCalendarViewModel } from "../../../view-models/calendar";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { UsersIcon } from "../../icons";
import { MemberChip } from "../../user/MemberChip";
import fieldStyles from "../CalendarFields/styles.module.css";
import type { ISubscribeCalendarFormInputs } from "./ISubscribeCalendarFormInputs";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  success: "Calendar added. It refreshes every hour.",
  failed: {
    key: "calendar-subscribe-failed",
    message: "Unable to add this calendar. Please try again.",
  },
  stale: {
    key: "calendar-household-changed",
    message: "Your household changed, so this calendar was not added.",
  },
};

interface ISubscribeCalendarFormProps {
  /** The colour a new calendar starts with. */
  color: string;
}

/** Adds a read-only calendar from an iCalendar (ICS) link, such as one published from Outlook. */
export function SubscribeCalendarForm({ color }: ISubscribeCalendarFormProps) {
  const id = useId();
  const vm = useSubscribeCalendarViewModel();
  const { values, set, reset } = useFormInput<ISubscribeCalendarFormInputs>({
    name: "",
    color,
    url: "",
    attendeeUserIds: vm.defaultAttendeeUserIds,
  });

  function validate() {
    if (!values.name.trim()) return "Enter a name.";
    return /^(https|webcal):\/\//i.test(values.url.trim())
      ? null
      : "Enter the calendar's https:// or webcal:// link.";
  }

  return (
    <Form
      action={async () => {
        const error = await vm.subscribe({
          name: values.name.trim(),
          color: values.color,
          url: values.url.trim(),
          attendeeUserIds: values.attendeeUserIds,
        });
        return error ? { error } : undefined;
      }}
      messages={messages}
      validate={validate}
      onSuccess={() => reset()}
      onStale={() => {}}
    >
      <FormGroup>
        <FormRow>
          <TextField
            label="Name"
            required
            maxLength={100}
            placeholder="e.g. Work"
            value={values.name}
            onChange={(event) => set("name", event.target.value)}
          />
        </FormRow>
        <FormRow>
          <div className={fieldStyles.field}>
            <label className={fieldStyles.label} htmlFor={`${id}-color`}>
              Colour
            </label>
            <input
              className={fieldStyles.color}
              id={`${id}-color`}
              type="color"
              value={values.color}
              onChange={(event) => set("color", event.target.value)}
            />
          </div>
        </FormRow>
        <FormRow>
          <TextField
            label="Calendar link (ICS)"
            required
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            maxLength={2000}
            placeholder="https://outlook.office365.com/owa/calendar/…/calendar.ics"
            value={values.url}
            onChange={(event) => set("url", event.target.value)}
          />
        </FormRow>
      </FormGroup>
      <FormGroup>
        <FormRow icon={<UsersIcon />}>
          <fieldset className={styles.attendees}>
            <legend className={styles.legend}>Events are for</legend>
            <div className={styles.attendeeField}>
              <span className={styles.label} aria-hidden="true">
                For
              </span>
              <div className={styles.choices}>
                {vm.members.map((member) => (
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
      </FormGroup>
      <FormMessages />
      <SubmitButton label="Subscribe" pendingLabel="Checking the link…" />
    </Form>
  );
}
