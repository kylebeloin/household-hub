import { createContext } from "react";

export interface IFormContext {
  pending: boolean;
  isStale: boolean;
  /** True while the controls must not accept input: pending or stale. */
  disabled: boolean;
  error: string;
  message: string;
}

export const FormContext = createContext<IFormContext | null>(null);
