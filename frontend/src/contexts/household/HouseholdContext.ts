import { createContext } from "react";
import type { HouseholdStore } from "./useHouseholdController";

export const HouseholdContext = createContext<HouseholdStore | null>(null);
