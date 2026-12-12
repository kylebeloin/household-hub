import { use, type ReactNode, type SubmitEvent } from "react";
import { FormDataContext } from "../../../contexts/form/FormDataContext";
import { StaleContextError } from "../../../services/errors";
import { useSubmission } from "../../../view-models/useSubmission";
import { Button } from "../../actions/Button";
import { useNotifyError } from "../../notifications";
import { FormContext, type IFormContext } from "./context";
import type { IFormMessages } from "./IFormMessages";
import type { IFormOutcome } from "./IFormOutcome";
import styles from "./styles.module.css";

export type { IFormMessages } from "./IFormMessages";
export type { IFormOutcome } from "./IFormOutcome";

const defaultStale = {
  key: "form-stale",
  message:
    "This content changed, so your changes were not saved. Reload the page before trying again.",
};

export interface IFormProps {
  children: ReactNode;
  /** Runs on submit. Throw for a failure; return an outcome for anything else. */
  action?: () => Promise<IFormOutcome | void>;
  messages: IFormMessages;
  /** Returns an inline error to stop the submit, or `null` to proceed. */
  validate?: () => string | null;
  onSuccess?: () => void;
  /**
   * Called when the server reports the targeted data changed. Giving it means
   * the owner reloads that data, so the form becomes usable again; without it
   * the form stays disabled and offers a page reload.
   */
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
  const formData = use(FormDataContext);
  const notifyError = useNotifyError();
  const { state, isPending, isStale, submit, reset } =
    useSubmission<IFormOutcome | void>();
  const run = action ?? formData?.submit;
  if (!run) throw new Error("Form requires an action or a form model provider");
  const submitAction = run;

  const disabled = isPending || isStale || externallyDisabled;
  const stale = messages.stale ?? defaultStale;

  let error = "";
  let message = "";
  switch (state.status) {
    case "invalid":
      error = state.message;
      break;
    case "failed":
      error = messages.failed.message;
      break;
    case "stale":
      error = stale.message;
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
    const result = await submit(
      submitAction,
      action ? validate : formData?.validate,
    );
    if (!result) return;
    const [data, failure] = result;
    if (!failure) {
      if (!data?.error && !data?.skipped) onSuccess?.();
      return;
    }
    const notice =
      failure instanceof StaleContextError ? stale : messages.failed;
    notifyError(notice.key, notice.message);
    if (failure instanceof StaleContextError && onStale) {
      onStale();
      reset();
    }
  }

  return (
    <FormContext value={value}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <fieldset className={styles.fields} disabled={disabled}>
          {children}
        </fieldset>
        {isStale && (
          <Button
            className={styles.reload}
            variant="primary"
            type="button"
            onClick={() => window.location.reload()}
          >
            Reload page
          </Button>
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
