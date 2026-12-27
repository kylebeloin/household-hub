import { NotFoundError, type DomainError } from "../../errors";
import { LogScope } from "../../logging";
import {
  JobStatus,
  type IJobListQuery,
  type IJobRecord,
  type IJobSummary,
} from "../../models/job";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { JobNotFailedError } from "./errors";
import type { IJobDashboardRepository } from "./IJobDashboardRepository";

interface IJobRecordRow {
  id: string;
  kind: string;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  run_at: Date;
  locked_by: string | null;
  locked_at: Date | null;
  last_error: string | null;
  completed_at: Date | null;
  failed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

const recordColumns = `id, kind, attempts, max_attempts, run_at, locked_by,
  locked_at, last_error, completed_at, failed_at, created_at, updated_at,
  CASE
    WHEN failed_at IS NOT NULL THEN 'failed'
    WHEN completed_at IS NOT NULL THEN 'completed'
    WHEN locked_by IS NOT NULL THEN 'running'
    ELSE 'queued'
  END AS status`;

const dashboardSql = {
  summary: `SELECT status, count(*)::int AS count
    FROM (SELECT ${recordColumns} FROM jobs) AS records
    GROUP BY status`,
  list: `SELECT * FROM (SELECT ${recordColumns} FROM jobs) AS records
    WHERE $1::text IS NULL OR status = $1
    ORDER BY updated_at DESC, id
    LIMIT $2`,
  retry: `UPDATE jobs
    SET failed_at = NULL, attempts = 0, run_at = now(), updated_at = now(),
      correlation_id = COALESCE($2, correlation_id)
    WHERE id = $1 AND failed_at IS NOT NULL
    RETURNING ${recordColumns}`,
  exists: "SELECT 1 FROM jobs WHERE id = $1",
} as const;

function iso(value: Date | null): string | null {
  return value?.toISOString() ?? null;
}

function jobRecord(row: IJobRecordRow): IJobRecord {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    runAt: row.run_at.toISOString(),
    lockedBy: row.locked_by,
    lockedAt: iso(row.locked_at),
    lastError: row.last_error,
    completedAt: iso(row.completed_at),
    failedAt: iso(row.failed_at),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export class PostgresJobDashboardRepository implements IJobDashboardRepository {
  summary(actorId: string): Promise<Result<IJobSummary, DomainError>> {
    return withActor<IJobSummary>(actorId, Access.adminOnly, async (client) => {
      const result = await client.query<{ status: JobStatus; count: number }>(
        dashboardSql.summary,
      );
      const summary: IJobSummary = {
        [JobStatus.Queued]: 0,
        [JobStatus.Running]: 0,
        [JobStatus.Completed]: 0,
        [JobStatus.Failed]: 0,
      };
      for (const row of result.rows) summary[row.status] = row.count;
      return [summary, null];
    });
  }

  list(
    actorId: string,
    query: IJobListQuery,
  ): Promise<Result<IJobRecord[], DomainError>> {
    return withActor<IJobRecord[]>(
      actorId,
      Access.adminOnly,
      async (client) => {
        const result = await client.query<IJobRecordRow>(dashboardSql.list, [
          query.status ?? null,
          query.limit,
        ]);
        return [result.rows.map(jobRecord), null];
      },
    );
  }

  retry(actorId: string, id: string): Promise<Result<IJobRecord, DomainError>> {
    return withActor<IJobRecord>(actorId, Access.adminOnly, async (client) => {
      const result = await client.query<IJobRecordRow>(dashboardSql.retry, [
        id,
        LogScope.requestId ?? null,
      ]);
      if (result.rows[0]) return [jobRecord(result.rows[0]), null];
      const exists = await client.query(dashboardSql.exists, [id]);
      return [
        null,
        exists.rowCount ? new JobNotFailedError() : new NotFoundError(),
      ];
    });
  }
}
