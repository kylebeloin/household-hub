import type { ICalendarInput, IHouseholdMember } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { CalendarFields, type ICalendarFormInputs } from "../CalendarFields";

const messages: IFormMessages = {
  failed: {
    key: "calendar-add-failed",
    message: "Unable to add this calendar. Please try again.",
  },
  stale: {
    key: "calendar-household-changed",
    message: "Your household changed, so this calendar was not added.",
  },
};

interface IAddCalendarFormProps {
  members: IHouseholdMember[];
  /** The colour a new calendar starts with. */
  color: string;
  onAdd: (input: ICalendarInput) => Promise<void>;
}

export function AddCalendarForm({
  members,
  color,
  onAdd,
}: IAddCalendarFormProps) {
  const { values, set, reset } = useFormInput<ICalendarFormInputs>({
    name: "",
    color,
    ownerUserId: null,
  });
  return (
    <Form
      action={() => onAdd({ ...values, name: values.name.trim() })}
      messages={messages}
      validate={() => (values.name.trim() ? null : "Enter a name.")}
      onSuccess={() => reset()}
      // The store reloads the household, so the form can be used again straight away.
      onStale={() => {}}
    >
      <CalendarFields values={values} set={set} members={members} />
      <FormMessages />
      <SubmitButton label="Add calendar" pendingLabel="Adding…" />
    </Form>
  );
}
