import { createContext } from "react";
import type { useUserViewModel } from "../../../view-models/useUserViewModel";

export const UserContext = createContext<ReturnType<
  typeof useUserViewModel
> | null>(null);
