/** A failure of the domain, independent of HTTP; `errorHandler` maps its subclasses to responses. */
export class DomainError extends Error {
  constructor(
    message: string,
    /** Machine-readable value the client can branch on. */
    readonly code?: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
