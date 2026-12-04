import { DomainError } from "./DomainError";

export class NotFoundError extends DomainError {
  constructor(message = "Not found", code?: string) {
    super(message, code);
  }
}
