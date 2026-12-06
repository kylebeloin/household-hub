import type { ZodType } from "zod";
import { zodValidate } from "./zodValidate";

/** Reads a response body and validates it with {@link zodValidate}, throwing when it does not match. */
export async function readJson<T>(
  response: Response,
  schema: ZodType<T>,
): Promise<T> {
  const body: unknown = await response.json();
  const [data, error] = zodValidate(body, schema);
  if (error) throw error;
  return data;
}
