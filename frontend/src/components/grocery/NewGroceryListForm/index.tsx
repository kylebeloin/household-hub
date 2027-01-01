import { useId } from "react";
import type { IGroceryListInput } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField, TitleField } from "../../forms/TextField";
import type { INewGroceryListFormInputs } from "./INewGroceryListFormInputs";

const messages: IFormMessages = {
  failed: {
    key: "grocery-list-add-failed",
    message: "Unable to create this list. Please try again.",
  },
  stale: {
    key: "grocery-household-changed",
    message: "Your household changed, so this list was not created.",
  },
};

interface INewGroceryListFormProps {
  /** Suggested for the tag field. */
  tags: string[];
  onCreate: (input: IGroceryListInput) => Promise<void>;
}

export function NewGroceryListForm({
  tags,
  onCreate,
}: INewGroceryListFormProps) {
  const tagListId = useId();
  const { values, bind } = useFormInput<INewGroceryListFormInputs>({
    name: "",
    tag: "",
  });

  return (
    <Form
      action={() =>
        onCreate({ name: values.name.trim(), tag: values.tag.trim() || null })
      }
      messages={messages}
      validate={() => (values.name.trim() ? null : "Enter a name.")}
      // The store reloads the household, so the form can be used again straight away.
      onStale={() => {}}
    >
      <TitleField
        label="Name"
        autoFocus
        required
        maxLength={100}
        {...bind("name")}
      />
      <FormGroup>
        <FormRow>
          <TextField
            label="Tag (optional)"
            help="Group trips of the same kind, like costco or weekly."
            maxLength={40}
            list={tagListId}
            autoCapitalize="none"
            {...bind("tag")}
          />
        </FormRow>
      </FormGroup>
      <datalist id={tagListId}>
        {tags.map((tag) => (
          <option key={tag} value={tag} />
        ))}
      </datalist>
      <FormMessages />
      <SubmitButton label="Create list" pendingLabel="Creating…" />
    </Form>
  );
}
