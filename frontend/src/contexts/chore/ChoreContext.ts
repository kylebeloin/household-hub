import { createContext } from "react";
import type { IDueChore } from "../../models";
import type { IChoreOverview } from "../../services/chore";
import type { IResolved } from "../../utils/resource";
import type { ChoreOverviewStore } from "./useChoreOverviewController";
import type { DueChoresStore } from "./useDueChoresController";

export const ChoreOverviewStoreContext =
  createContext<ChoreOverviewStore | null>(null);

export const ChoreOverviewContext =
  createContext<IResolved<IChoreOverview> | null>(null);

export const DueChoresStoreContext = createContext<DueChoresStore | null>(null);

export const DueChoresContext = createContext<IResolved<IDueChore[]> | null>(
  null,
);
