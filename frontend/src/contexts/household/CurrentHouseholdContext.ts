import { createContext } from "react";
import type { IHouseholdData } from "../../services/household";

/** The signed-in user's household, provided once `HouseholdScope` has resolved it and found one. */
export const CurrentHouseholdContext = createContext<IHouseholdData | null>(
  null,
);
