import { use } from "react";
import type { IUser } from "../../models";
import { useUserStore } from "./useUserStore";

/** The signed-in user, or `null`. Suspends while it loads, so call it under a boundary. */
export function useUser(): IUser | null {
  const { promise } = useUserStore();
  const user = use(promise);
  return user;
}
