import { DomainError } from "./DomainError";

export class ForbiddenError extends DomainError {
  constructor(message = "Forbidden", code?: string) {
    super(message, code);
  }
}
