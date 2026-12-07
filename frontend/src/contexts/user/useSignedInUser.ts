import type { IUser } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { SignedInUserContext } from "./SignedInUserContext";

/** The signed-in user, never `null` and never suspending. Use below `RequireUser`. */
export function useSignedInUser(): IUser {
  return useRequiredContext(
    SignedInUserContext,
    "useSignedInUser",
    "RequireUser",
  );
}
