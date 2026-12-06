import { HttpStatus } from "../../utils/http";
import { zodValidate } from "../../utils/validation";
import { HouseholdContextChangedError } from "./errors";
import { householdContextChangedSchema } from "./householdSchemas";

/** Throws `HouseholdContextChangedError` when the server rejected a request because the household changed. */
export async function assertHouseholdUnchanged(
  response: Response,
): Promise<void> {
  if (response.status !== HttpStatus.Conflict) return;
  const body: unknown = await response.json().catch(() => null);
  const [, error] = zodValidate(body, householdContextChangedSchema);
  if (!error) throw new HouseholdContextChangedError();
}
