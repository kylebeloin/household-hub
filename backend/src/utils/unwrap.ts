import type { Result } from "./types";

/** Returns the data or throws the error, so the caller does not branch on it. */
export function unwrap<T>(result: Result<T>): T {
  const [data, error] = result;
  if (error) throw error;
  return data;
}
