import { useId, type SubmitEvent } from "react";
import type { IHouseholdMember } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { useSubmission } from "../../../view-models/useSubmission";
import { useNotifyError } from "../../notifications";
import { AssigneeSelect } from "../AssigneeSelect";
import styles from "./styles.module.css";

interface IAddTodoFormProps {
  members: IHouseholdMember[];
  defaultAssignee: string | null;
  disabled: boolean;
  onAdd: (title: string, assigneeUserId: string | null) => Promise<void>;
}

export function AddTodoForm({
  members,
  defaultAssignee,
  disabled,
  onAdd,
}: IAddTodoFormProps) {
  const id = useId();
  const input = useFormInput({ title: "", assignee: defaultAssignee ?? "" });
  const submission = useSubmission<void>();
  const notifyError = useNotifyError();
  const busy = disabled || submission.isPending || submission.isStale;
  const error =
    submission.state.status === "invalid"
      ? submission.state.message
      : submission.state.status === "failed"
        ? "Unable to add this to-do. Please try again."
        : submission.isStale
          ? "Your household changed. This to-do was not added."
          : "";

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const result = await submission.submit(
      () => onAdd(input.values.title.trim(), input.values.assignee || null),
      () =>
        input.values.title.trim()
          ? null
          : "Enter a title containing 1–200 characters.",
    );
    if (!result) return;
    const [, failure] = result;
    if (failure) {
      notifyError(
        "todo-add-failed",
        "We couldn't add your to-do. Please try again.",
      );
    } else {
      input.reset();
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <fieldset className={styles.fields} disabled={busy}>
        <legend className={styles.legend}>Add a to-do</legend>
        <label className={styles.label} htmlFor={id}>
          Title
        </label>
        <input
          className={styles.input}
          id={id}
          required
          maxLength={200}
          aria-describedby={`${id}-error`}
          aria-invalid={!!error}
          {...input.bind("title")}
        />
        <AssigneeSelect
          members={members}
          value={input.values.assignee || null}
          onChange={(value) => input.set("assignee", value ?? "")}
        />
        <button className={styles.button} type="submit">
          {submission.isPending ? "Adding…" : "Add to-do"}
        </button>
      </fieldset>
      <p className={styles.error} id={`${id}-error`} role="alert">
        {error}
      </p>
    </form>
  );
}
