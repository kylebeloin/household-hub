import { tryCatch } from "./tryCatch";

/** Accepts IANA names only; engines also accept offsets such as "+05:00", which the API rejects. */
export function isValidTimeZone(value: string): boolean {
  if (/^[+-]/.test(value)) return false;
  const [, error] = tryCatch(
    () => new Intl.DateTimeFormat("en", { timeZone: value }),
  );
  return !error;
}
