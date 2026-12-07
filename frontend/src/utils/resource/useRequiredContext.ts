import { use, type Context } from "react";

/** Reads a context that must have a provider above it; `hook` and `provider` name both in the error. */
export function useRequiredContext<T>(
  context: Context<T | null>,
  hook: string,
  provider: string,
): T {
  const value = use(context);
  if (value === null) throw new Error(`${hook} called outside ${provider}`);
  return value;
}
