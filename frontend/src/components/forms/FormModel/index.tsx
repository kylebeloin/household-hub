import { createContext, use, type PropsWithChildren } from "react";
import { FormDataContext } from "../../../contexts/form/FormDataContext";
import {
  useFormModel,
  type FormModelOptions,
} from "../../../view-models/useFormModel";

export function createFormModelContext<
  TDraft extends object,
  TPayload extends object,
>() {
  type FormModel = ReturnType<typeof useFormModel<TDraft, TPayload>>;
  const Context = createContext<FormModel | null>(null);

  function Provider(
    props: PropsWithChildren<FormModelOptions<TDraft, TPayload>>,
  ) {
    const model = useFormModel(props);
    return (
      <Context value={model}>
        <FormDataContext value={model}>{props.children}</FormDataContext>
      </Context>
    );
  }

  function useFormData(): FormModel {
    const model = use(Context);
    if (!model) throw new Error("Form model provider is missing");
    return model;
  }

  return { Provider, useFormData };
}
