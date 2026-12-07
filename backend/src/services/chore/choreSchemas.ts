import { z } from "zod";
import {
  ChoreAssignment,
  ChoreSchedule,
  type IChoreInput,
} from "../../models/chore";
import { recurrenceRuleSchema } from "../calendar";

const idSchema = z.uuid().transform((id) => id.toLowerCase());

export const choreInputSchema = z
  .strictObject({
    title: z.string().trim().min(1).max(200),
    points: z.number().int().min(0).max(1000).default(0),
    schedule: z.enum([
      ChoreSchedule.Fixed,
      ChoreSchedule.AfterCompletion,
      ChoreSchedule.Once,
    ]),
    rrule: recurrenceRuleSchema.nullable().default(null),
    intervalDays: z.number().int().min(1).max(365).nullable().default(null),
    startsOn: z.iso.date(),
    assignment: z.enum([ChoreAssignment.Fixed, ChoreAssignment.Rotate]),
    assigneeUserId: idSchema.nullable().default(null),
    rotationUserIds: z.array(idSchema).max(20).default([]),
  })
  .refine(
    (value) => (value.schedule === ChoreSchedule.Fixed) === !!value.rrule,
    {
      message: "A fixed schedule needs an RRULE, and only it may have one",
      path: ["rrule"],
    },
  )
  .refine(
    (value) =>
      (value.schedule === ChoreSchedule.AfterCompletion) ===
      (value.intervalDays !== null),
    {
      message: "An after-completion schedule needs intervalDays, and only it",
      path: ["intervalDays"],
    },
  )
  .refine(
    (value) =>
      value.assignment === ChoreAssignment.Rotate
        ? value.rotationUserIds.length > 0 &&
          new Set(value.rotationUserIds).size ===
            value.rotationUserIds.length &&
          value.assigneeUserId === null
        : value.rotationUserIds.length === 0,
    {
      message:
        "A rotation needs distinct members and no fixed assignee; a fixed assignment has no rotation",
      path: ["rotationUserIds"],
    },
  ) satisfies z.ZodType<IChoreInput>;
