import { ConflictError } from "../../../errors";

export class JobNotFailedError extends ConflictError {
  constructor() {
    super("Only a failed job can be retried", "JOB_NOT_FAILED");
  }
}
