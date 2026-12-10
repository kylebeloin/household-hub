/** Number of jobs in each status. */
export interface IJobSummary {
  queued: number;
  running: number;
  completed: number;
  failed: number;
}
