import type { IChoreOccurrence } from "./IChoreOccurrence";

/** An open occurrence due today or earlier, with what the chore is. */
export interface IDueChore extends IChoreOccurrence {
  title: string;
  points: number;
}
