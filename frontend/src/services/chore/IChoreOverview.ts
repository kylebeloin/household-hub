import type { IChore, IDueChore } from "../../models";

/** The chores page: every active chore and what is due now. */
export interface IChoreOverview {
  chores: IChore[];
  due: IDueChore[];
}
