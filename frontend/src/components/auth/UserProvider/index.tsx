import { use, type PropsWithChildren } from "react";
import { useUserViewModel } from "../../../view-models/useUserViewModel";
import { UserContext } from "./context";

export function UserProvider({ children }: PropsWithChildren) {
  const user = useUserViewModel();
  return <UserContext value={user}>{children}</UserContext>;
}

export function useUser() {
  const context = use(UserContext);
  if (!context) throw new Error("useUser called outside UserProvider");
  return context;
}
