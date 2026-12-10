export interface IJobSchedule {
  kind: string;
  everyMs: number;
  payload?: unknown;
}
