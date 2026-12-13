import { z } from "zod";
import {
  jobRecordSchema,
  jobSummarySchema,
  type IJobRecord,
  type IJobSummary,
  type JobStatus,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { SessionExpiredError } from "../errors";

const jobListSchema = z.array(jobRecordSchema);

async function request(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status === HttpStatus.Unauthorized)
    throw new SessionExpiredError("Session expired");
  if (response.status !== HttpStatus.Ok) {
    throw new Error("Jobs request failed");
  }
  return response;
}

/** The admin-only background jobs API. */
export class JobService {
  static async summary(signal?: AbortSignal): Promise<IJobSummary> {
    return readJson(
      await request("/api/jobs/summary", { signal }),
      jobSummarySchema,
    );
  }

  /** Most recently updated first; every status when `status` is omitted. */
  static async list(
    status?: JobStatus,
    signal?: AbortSignal,
  ): Promise<IJobRecord[]> {
    const query = status ? `?${new URLSearchParams({ status })}` : "";
    return readJson(
      await request(`/api/jobs${query}`, { signal }),
      jobListSchema,
    );
  }

  /** Queues a failed job to run now with its attempts reset. */
  static async retry(id: string): Promise<IJobRecord> {
    return readJson(
      await request(`/api/jobs/${encodeURIComponent(id)}/retry`, {
        method: "POST",
      }),
      jobRecordSchema,
    );
  }
}
