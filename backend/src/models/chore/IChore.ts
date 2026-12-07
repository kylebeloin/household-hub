import type { IChoreInput } from "./IChoreInput";
import type { IChoreOccurrence } from "./IChoreOccurrence";

export interface IChore extends IChoreInput {
  id: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  /** The open occurrence, which may not be due yet; `null` once a one-off is done. */
  next: IChoreOccurrence | null;
}
