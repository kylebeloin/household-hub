import { createContext } from "react";
import type { IUser } from "../../models";

/** The signed-in user, provided once `RequireUser` has resolved the session. */
export const SignedInUserContext = createContext<IUser | null>(null);
