import type {
  ChoreAssignment,
  ChoreOccurrenceStatus,
  ChoreSchedule,
} from "../../models/chore";

export interface IChoreRow {
  id: string;
  title: string;
  points: number;
  schedule: ChoreSchedule;
  rrule: string | null;
  interval_days: number | null;
  starts_on: string;
  assignment: ChoreAssignment;
  assignee_user_id: string | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface IChoreOccurrenceRow {
  id: string;
  chore_id: string;
  assignee_user_id: string | null;
  due_date: string;
  status: ChoreOccurrenceStatus;
  resolved_at: Date | null;
  resolved_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface IDueChoreRow extends IChoreOccurrenceRow {
  title: string;
  points: number;
}
