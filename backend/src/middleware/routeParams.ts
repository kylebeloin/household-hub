import { z } from "zod";

/** A UUID route segment, lowercased to match stored IDs. */
export const uuidParam = z.uuid().toLowerCase();

/** Params for routes whose only parameter is `:id`. */
export const idParamsSchema = z.object({ id: uuidParam });

export type IdParams = z.infer<typeof idParamsSchema>;
