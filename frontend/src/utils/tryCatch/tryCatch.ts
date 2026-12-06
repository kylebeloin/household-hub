import type { Result } from "../types";

function toError(thrown: unknown): Error {
  return thrown instanceof Error
    ? thrown
    : new Error(String(thrown), { cause: thrown });
}

/** Turns a throw into a `Result`, so callers branch on `error` instead of nesting `try`/`catch`. */
export function tryCatch<T>(work: () => Promise<T>): Promise<Result<T>>;
export function tryCatch<T>(work: () => T): Result<T>;
export function tryCatch<T>(
  work: () => T | Promise<T>,
): Result<T> | Promise<Result<T>> {
  try {
    const value = work();
    return value instanceof Promise
      ? value.then(
          (data): Result<T> => [data, null],
          (thrown: unknown): Result<T> => [null, toError(thrown)],
        )
      : [value, null];
  } catch (thrown) {
    return [null, toError(thrown)];
  }
}
