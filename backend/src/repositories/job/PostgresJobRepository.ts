import { Database } from "../../db/Database";
import { LogScope } from "../../logging";
import type { IJob, INewJob } from "../../models/job";
import type { IJobRepository } from "./IJobRepository";

interface IJobRow {
  id: string;
  kind: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  correlation_id: string | null;
}

const defaultMaxAttempts = 5;

const jobSql = {
  enqueue: `
    INSERT INTO jobs (kind, payload, run_at, dedupe_key, max_attempts, correlation_id)
    VALUES ($1, $2, COALESCE($3::timestamptz, now()), $4, $5, $6)
    ON CONFLICT (dedupe_key) DO NOTHING
  `,
  claim: `
    UPDATE jobs
    SET locked_by = $1, locked_at = now(), attempts = attempts + 1, updated_at = now()
    WHERE id IN (
      SELECT id FROM jobs
      WHERE completed_at IS NULL AND failed_at IS NULL AND run_at <= now()
        AND (locked_at IS NULL OR locked_at < now() - make_interval(secs => $3::double precision / 1000))
      ORDER BY run_at
      FOR UPDATE SKIP LOCKED
      LIMIT $2
    )
    RETURNING id, kind, payload, attempts, max_attempts, correlation_id
  `,
  complete: `
    UPDATE jobs
    SET completed_at = now(), locked_by = NULL, locked_at = NULL, last_error = NULL, updated_at = now()
    WHERE id = $1 AND locked_by = $2
  `,
  fail: `
    UPDATE jobs
    SET locked_by = NULL, locked_at = NULL, last_error = $3,
      run_at = COALESCE($4::timestamptz, run_at),
      failed_at = CASE WHEN $4::timestamptz IS NULL THEN now() END,
      updated_at = now()
    WHERE id = $1 AND locked_by = $2
  `,
  prune: `
    DELETE FROM jobs
    WHERE COALESCE(completed_at, failed_at) < now() - make_interval(secs => $1::double precision / 1000)
  `,
} as const;

export class PostgresJobRepository implements IJobRepository {
  async enqueue(job: INewJob): Promise<boolean> {
    const result = await Database.connection.query(jobSql.enqueue, [
      job.kind,
      JSON.stringify(job.payload ?? {}),
      job.runAt ?? null,
      job.dedupeKey ?? null,
      job.maxAttempts ?? defaultMaxAttempts,
      LogScope.requestId ?? null,
    ]);
    return result.rowCount === 1;
  }

  async claim(
    workerId: string,
    limit: number,
    lockTimeoutMs: number,
  ): Promise<IJob[]> {
    const result = await Database.connection.query<IJobRow>(jobSql.claim, [
      workerId,
      limit,
      lockTimeoutMs,
    ]);
    return result.rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      payload: row.payload,
      attempts: row.attempts,
      maxAttempts: row.max_attempts,
      correlationId: row.correlation_id,
    }));
  }

  async complete(id: string, workerId: string): Promise<boolean> {
    const result = await Database.connection.query(jobSql.complete, [
      id,
      workerId,
    ]);
    return result.rowCount === 1;
  }

  async fail(
    id: string,
    workerId: string,
    error: string,
    retryAt: Date | null,
  ): Promise<boolean> {
    const result = await Database.connection.query(jobSql.fail, [
      id,
      workerId,
      error,
      retryAt,
    ]);
    return result.rowCount === 1;
  }

  async prune(olderThanMs: number): Promise<number> {
    const result = await Database.connection.query(jobSql.prune, [olderThanMs]);
    return result.rowCount ?? 0;
  }
}
