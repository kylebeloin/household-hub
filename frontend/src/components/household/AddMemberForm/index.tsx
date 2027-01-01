import type { IHouseholdMemberInput } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { householdFormMessages } from "../householdFormMessages";
import type { IAddMemberFormInputs } from "./IAddMemberFormInputs";

interface IAddMemberFormProps {
  onAdd: (input: IHouseholdMemberInput) => Promise<void>;
  onAdded?: () => void;
  onStale: () => void;
  disabled: boolean;
}

const defaults: IAddMemberFormInputs = {
  email: "",
  displayName: "",
  password: "",
};

export function AddMemberForm({
  onAdd,
  onAdded,
  onStale,
  disabled,
}: IAddMemberFormProps) {
  const { values, bind, reset } = useFormInput(defaults);

  function validate() {
    return values.displayName.trim() && values.email.trim()
      ? null
      : "Enter a display name and email.";
  }

  return (
    <Form
      action={() =>
        onAdd({
          email: values.email.trim(),
          displayName: values.displayName.trim(),
          password: values.password,
        })
      }
      messages={householdFormMessages}
      validate={validate}
      onSuccess={() => {
        reset();
        onAdded?.();
      }}
      onStale={onStale}
      disabled={disabled}
    >
      <FormGroup>
        <FormRow>
          <TextField
            label="Display name"
            required
            maxLength={200}
            {...bind("displayName")}
          />
        </FormRow>
        <FormRow>
          <TextField
            label="Email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            {...bind("email")}
          />
        </FormRow>
        <FormRow>
          <TextField
            label="Initial password"
            type="password"
            required
            minLength={12}
            maxLength={1024}
            autoComplete="new-password"
            placeholder="At least 12 characters"
            {...bind("password")}
          />
        </FormRow>
      </FormGroup>
      <FormMessages />
      <SubmitButton label="Add member" pendingLabel="Adding…" />
    </Form>
  );
}
