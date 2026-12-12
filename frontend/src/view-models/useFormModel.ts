import { useState } from "react";
import { useFormInput } from "./useFormInput";

export interface IFormModelOutcome {
  error?: string;
  message?: string;
  skipped?: boolean;
}

interface IFormModelOptions<TDraft extends object, TPayload extends object> {
  initialValues: TDraft;
  normalize: (values: TDraft) => TPayload;
  validate?: (values: TPayload) => string | null;
  noChangesMessage?: string;
}

export type FormModelOptions<
  TDraft extends object,
  TPayload extends object,
> = IFormModelOptions<TDraft, TPayload> &
  (
    | {
        mode: "changes";
        action: (
          values: Partial<TPayload>,
        ) => Promise<IFormModelOutcome | void>;
      }
    | {
        mode: "all";
        action: (values: TPayload) => Promise<IFormModelOutcome | void>;
      }
  );

function equal(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  return (
    Array.isArray(left) &&
    Array.isArray(right) &&
    left.length === right.length &&
    left.every((value, index) => equal(value, right[index]))
  );
}

export function useFormModel<TDraft extends object, TPayload extends object>(
  options: FormModelOptions<TDraft, TPayload>,
) {
  const input = useFormInput(options.initialValues);
  const [baseline, setBaseline] = useState(() =>
    options.normalize(options.initialValues),
  );

  function validate() {
    return options.validate?.(options.normalize(input.values)) ?? null;
  }

  async function submit(): Promise<IFormModelOutcome | void> {
    const values = options.normalize(input.values);
    if (options.mode === "all") {
      const outcome = await options.action(values);
      if (!outcome?.error && !outcome?.skipped) setBaseline(values);
      return outcome;
    }

    const changes: Partial<TPayload> = {};
    for (const key of Object.keys(values) as (keyof TPayload)[]) {
      if (!equal(values[key], baseline[key])) changes[key] = values[key];
    }
    if (Object.keys(changes).length === 0) {
      return { message: options.noChangesMessage, skipped: true };
    }
    const outcome = await options.action(changes);
    if (!outcome?.error && !outcome?.skipped) {
      setBaseline((previous) => ({ ...previous, ...changes }));
    }
    return outcome;
  }

  return { ...input, validate, submit };
}
