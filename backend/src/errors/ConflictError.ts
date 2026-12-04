import { DomainError } from "./DomainError";

export class ConflictError extends DomainError {
  constructor(message = "Conflict", code?: string) {
    super(message, code);
  }
}
