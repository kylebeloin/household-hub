import { createContext } from "react";

export interface IFormDataOutcome {
  error?: string;
  message?: string;
  skipped?: boolean;
}

export interface IFormDataContext {
  validate: () => string | null;
  submit: () => Promise<IFormDataOutcome | void>;
}

export const FormDataContext = createContext<IFormDataContext | null>(null);
