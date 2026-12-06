import type { PropsWithChildren } from "react";
import { UserContext } from "./UserContext";
import { useUserController } from "./useUserController";

export function UserProvider({ children }: PropsWithChildren) {
  const store = useUserController();
  return <UserContext value={store}>{children}</UserContext>;
}
