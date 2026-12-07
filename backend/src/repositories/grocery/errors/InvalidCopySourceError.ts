import { UnprocessableError } from "../../../errors";

export class InvalidCopySourceError extends UnprocessableError {
  constructor() {
    super(
      "Copy source must be a grocery list in this household",
      "INVALID_COPY_SOURCE",
    );
  }
}
