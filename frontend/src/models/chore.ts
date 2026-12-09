import { z } from "zod";

export const ChoreSchedule = {
  /** Repeats on an RRULE. */
  Fixed: "fixed",
  /** Due a number of days after the last one was done or skipped. */
  AfterCompletion: "after_completion",
  Once: "once",
} as const;
export type ChoreSchedule = (typeof ChoreSchedule)[keyof typeof ChoreSchedule];

export const ChoreAssignment = {
  /** Always the same person, or anyone. */
  Fixed: "fixed",
  /** Takes turns through an ordered subset of members. */
  Rotate: "rotate",
} as const;
export type ChoreAssignment =
  (typeof ChoreAssignment)[keyof typeof ChoreAssignment];

export const ChoreOccurrenceStatus = {
  Open: "open",
  Done: "done",
  Skipped: "skipped",
} as const;
export type ChoreOccurrenceStatus =
  (typeof ChoreOccurrenceStatus)[keyof typeof ChoreOccurrenceStatus];

export interface IChoreInput {
  title: string;
  points: number;
  schedule: ChoreSchedule;
  /** Fixed schedule only. */
  rrule: string | null;
  /** After-completion schedule only. */
  intervalDays: number | null;
  /** The first day it can be due, in the household's zone. */
  startsOn: string;
  assignment: ChoreAssignment;
  /** Fixed assignment only; `null` means anyone. */
  assigneeUserId: string | null;
  /** Rotation only, in turn order. */
  rotationUserIds: string[];
}

export interface IChoreOccurrence {
  id: string;
  choreId: string;
  assigneeUserId: string | null;
  dueDate: string;
  status: ChoreOccurrenceStatus;
  resolvedAt: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IChore extends IChoreInput {
  id: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  /** The open occurrence, which may not be due yet. */
  next: IChoreOccurrence | null;
}

/** An occurrence in the due checklist, optionally completed today, with what the chore is. */
export interface IDueChore extends IChoreOccurrence {
  title: string;
  points: number;
}

const dateSchema = z.iso.date();

export const choreOccurrenceSchema = z.object({
  id: z.uuid(),
  choreId: z.uuid(),
  assigneeUserId: z.uuid().nullable(),
  dueDate: dateSchema,
  status: z.enum([
    ChoreOccurrenceStatus.Open,
    ChoreOccurrenceStatus.Done,
    ChoreOccurrenceStatus.Skipped,
  ]),
  resolvedAt: z.iso.datetime().nullable(),
  resolvedBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IChoreOccurrence>;

export const choreSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  points: z.number().int(),
  schedule: z.enum([
    ChoreSchedule.Fixed,
    ChoreSchedule.AfterCompletion,
    ChoreSchedule.Once,
  ]),
  rrule: z.string().nullable(),
  intervalDays: z.number().int().nullable(),
  startsOn: dateSchema,
  assignment: z.enum([ChoreAssignment.Fixed, ChoreAssignment.Rotate]),
  assigneeUserId: z.uuid().nullable(),
  rotationUserIds: z.array(z.uuid()),
  createdBy: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  next: choreOccurrenceSchema.nullable(),
}) satisfies z.ZodType<IChore>;

export const dueChoreSchema = choreOccurrenceSchema.extend({
  title: z.string(),
  points: z.number().int(),
}) satisfies z.ZodType<IDueChore>;
