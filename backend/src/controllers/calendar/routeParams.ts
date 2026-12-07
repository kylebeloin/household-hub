import type { Request } from "express";
import { z } from "zod";
import { HttpBadRequest } from "../../http";
import { occurrenceKeySchema } from "../../services/calendar";

export function routeId(request: Request): string {
  const parsed = z.uuid().safeParse(request.params.id);
  if (!parsed.success) throw new HttpBadRequest();
  return parsed.data.toLowerCase();
}

export function routeOriginalStart(request: Request): string {
  const parsed = occurrenceKeySchema.safeParse(request.params.originalStart);
  if (!parsed.success) throw new HttpBadRequest();
  return parsed.data;
}
