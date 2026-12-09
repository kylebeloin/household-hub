import type { IChoreOccurrence } from "./IChoreOccurrence";

/** An occurrence in the due checklist, optionally completed today, with what the chore is. */
export interface IDueChore extends IChoreOccurrence {
  title: string;
  points: number;
}
