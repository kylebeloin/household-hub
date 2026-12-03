import type { ZodType } from "zod";
import type { Result } from "../types";

/**
 * Validates an object against a Zod schema.
 *
 * This differs from {@link ZodType.safeParse} in that upon success,
 * the original object is returned instead of the parsed object.
 * In other words, the validation is non-destructive, or data-preserving.
 * This is useful when you want to validate an object without
 * automatically stripping unchecked properties.
 *
 * **NOTE:** Since the original object is returned, the zod schema
 * must not have any transformations that would change the object.
 *
 * @param obj - The object to validate.
 * @param schema - The Zod schema to validate against.
 * @returns A {@link Result} where upon success, the first element is the same object entered,
 * and upon failure, the second element is the error.
 */
export function zodValidate<T>(obj: unknown, schema: ZodType<T>): Result<T> {
  const parseResult = schema.safeParse(obj);
  if (parseResult.success) {
    return [obj as T, null];
  }
  return [null, parseResult.error];
}
