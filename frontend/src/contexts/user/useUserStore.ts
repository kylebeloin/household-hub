import { use } from "react";
import { UserContext } from "./UserContext";
import type { UserStore } from "./useUserController";

/** The user's resource and its commands (login, logout, refresh), without resolving it. */
export function useUserStore(): UserStore {
  const store = use(UserContext);
  if (!store) throw new Error("useUserStore called outside UserProvider");
  return store;
}
