import { use, type ReactNode, type SubmitEvent } from "react";
import { StaleContextError } from "../../../services/errors";
import { useSubmission } from "../../../view-models/useSubmission";
import { NotificationType, useNotification } from "../../notifications";
import { FormContext, type IFormContext } from "./context";
import type { IFormMessages } from "./IFormMessages";
import type { IFormOutcome } from "./IFormOutcome";
import styles from "./styles.module.css";

export type { IFormMessages } from "./IFormMessages";
export type { IFormOutcome } from "./IFormOutcome";

const defaultStale = {
  key: "form-stale",
  title: "Content changed",
  body: "This content changed, so your changes were not saved. Reload the page before trying again.",
};

export interface IFormProps {
  children: ReactNode;
  /** Runs on submit. Throw for a failure; return an outcome for anything else. */
  action: () => Promise<IFormOutcome | void>;
  messages: IFormMessages;
  /** Returns an inline error to stop the submit, or `null` to proceed. */
  validate?: () => string | null;
  onSuccess?: () => void;
  /** Called when the server reports the targeted data changed. */
  onStale?: () => void;
  /** Disables the form from outside, for example while a sibling form saves. */
  disabled?: boolean;
}

export function Form({
  children,
  action,
  messages,
  validate,
  onSuccess,
  onStale,
  disabled: externallyDisabled = false,
}: IFormProps) {
  const notify = useNotification();
  const { state, isPending, isStale, submit } =
    useSubmission<IFormOutcome | void>();

  const disabled = isPending || isStale || externallyDisabled;
  const stale = messages.stale ?? defaultStale;

  let error = "";
  let message = "";
  switch (state.status) {
    case "invalid":
      error = state.message;
      break;
    case "failed":
      error = messages.failed.error;
      break;
    case "stale":
      error = stale.body;
      break;
    case "succeeded":
      error = state.data?.error ?? "";
      if (!error) message = state.data?.message ?? messages.success ?? "";
      break;
  }

  const value: IFormContext = {
    pending: isPending,
    isStale,
    disabled,
    error,
    message,
  };

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const result = await submit(action, validate);
    if (!result) return;
    const [data, failure] = result;
    if (!failure) {
      if (!data?.error) onSuccess?.();
      return;
    }
    const toast =
      failure instanceof StaleContextError ? stale : messages.failed;
    notify({
      type: NotificationType.Basic,
      key: toast.key,
      content: { title: toast.title, body: toast.body },
      options: { isError: true },
    });
    if (failure instanceof StaleContextError) onStale?.();
  }

  return (
    <FormContext value={value}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <fieldset className={styles.fields} disabled={disabled}>
          {children}
        </fieldset>
        {isStale && (
          <button
            className={styles.reload}
            type="button"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
        )}
      </form>
    </FormContext>
  );
}

export function useForm(): IFormContext {
  const context = use(FormContext);
  if (!context) throw new Error("useForm called outside Form");
  return context;
}
