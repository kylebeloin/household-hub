import { DomainError } from "./DomainError";

export class UnprocessableError extends DomainError {
  constructor(message = "Unprocessable entity", code?: string) {
    super(message, code);
  }
}
