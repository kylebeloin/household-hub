import { createContext } from "react";
import type { UserStore } from "./useUserController";

export const UserContext = createContext<UserStore | null>(null);
