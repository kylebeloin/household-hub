import { useId } from "react";
import type { ICalendar } from "../../../models";
import {
  useQuickCreateViewModel,
  type IEventPrefill,
} from "../../../view-models/calendar";
import { useFormInput } from "../../../view-models/useFormInput";
import { Button } from "../../actions/Button";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "event-save-failed",
    message: "Unable to add this event. Please try again.",
  },
  stale: {
    key: "event-household-changed",
    message: "Your household changed, so this event was not added.",
  },
};

interface IQuickCreateProps {
  date: string;
  time?: string;
  timeZone: string;
  calendars: (ICalendar & { visible?: boolean })[];
  onClose: () => void;
  /** Opens the full form with what was typed so far. */
  onMoreOptions: (prefill: IEventPrefill) => void;
}

/** Add an event with just a title, at the tapped time or day. */
export function QuickCreate({
  onClose,
  onMoreOptions,
  ...options
}: IQuickCreateProps) {
  const id = useId();
  const vm = useQuickCreateViewModel(options);
  const { values, bind } = useFormInput<IEventPrefill>(vm.initial);

  if (!vm.writableCalendars.length)
    return <p>There is no calendar you can add events to.</p>;
  return (
    <Form
      action={() => vm.save(values)}
      messages={messages}
      validate={() => (values.title.trim() ? null : "Enter a title.")}
      onSuccess={onClose}
      onStale={() => {}}
    >
      <p className={styles.when}>{vm.when}</p>
      <FormGroup>
        <FormRow>
          <TextField
            label="Title"
            required
            maxLength={200}
            {...bind("title")}
          />
        </FormRow>
        {vm.writableCalendars.length > 1 && (
          <FormRow>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-calendar`}>
                Calendar
              </label>
              <select
                className={styles.control}
                id={`${id}-calendar`}
                {...bind("calendarId")}
              >
                {vm.writableCalendars.map((calendar) => (
                  <option key={calendar.id} value={calendar.id}>
                    {calendar.name}
                  </option>
                ))}
              </select>
            </div>
          </FormRow>
        )}
      </FormGroup>
      <FormMessages />
      <div className={styles.actions}>
        <SubmitButton label="Save" pendingLabel="Saving…" />
        <Button
          type="button"
          onClick={() =>
            onMoreOptions({ ...values, title: values.title.trim() })
          }
        >
          More options
        </Button>
      </div>
    </Form>
  );
}
