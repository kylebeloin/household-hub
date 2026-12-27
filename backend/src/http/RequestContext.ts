import { AsyncLocalStorage, AsyncResource } from "node:async_hooks";
import type { Request, Response } from "express";
import type { IUser } from "../models/user";
import type { IAuthenticatedSession } from "../services/auth";
import { HttpUnauthorized } from "./HttpError";

/** Per-request state, reachable anywhere below the `currentRequest` middleware without passing `request`/`response`. */
export class RequestContext {
  private static readonly storage = new AsyncLocalStorage<RequestContext>();

  private readonly abortController = new AbortController();

  private constructor(
    readonly request: Request,
    readonly response: Response,
    /** Correlates this request's log events, the `X-Request-Id` response header and any job it enqueues. */
    readonly requestId: string,
  ) {
    response.once("close", () => {
      if (!response.writableFinished) this.abortController.abort();
    });
  }

  /** Throws when called outside a request handled by the `currentRequest` middleware. */
  static get current(): RequestContext {
    const instance = RequestContext.storage.getStore();
    if (!instance) throw new Error("No current request");
    return instance;
  }

  static run(
    request: Request,
    response: Response,
    requestId: string,
    callback: () => void,
  ): void {
    RequestContext.storage.run(
      new RequestContext(request, response, requestId),
      callback,
    );
  }

  /** Keeps the current request across callbacks that Node runs outside the async chain, such as body-parser's stream events. */
  static bind<A extends unknown[], R>(
    callback: (...args: A) => R,
  ): (...args: A) => R {
    return AsyncResource.bind(callback);
  }

  /** Aborts when the client disconnects before the response is finished. */
  get signal(): AbortSignal {
    return this.abortController.signal;
  }

  get isClosed(): boolean {
    return this.response.writableEnded || this.signal.aborted;
  }

  /** Throws 401 when `requireAuth` has not run. */
  get session(): IAuthenticatedSession {
    const session = this.response.locals.session as
      IAuthenticatedSession | undefined;
    if (!session) throw new HttpUnauthorized();
    return session;
  }

  /** The session when `requireAuth` has run; for logging, which must not throw. */
  get optionalSession(): IAuthenticatedSession | undefined {
    return this.response.locals.session as IAuthenticatedSession | undefined;
  }

  set session(session: IAuthenticatedSession) {
    this.response.locals.session = session;
  }

  get user(): IUser {
    return this.session.user;
  }

  setValidatedBody(body: unknown): void {
    this.response.locals.body = body;
  }

  /** The caller asserts the type; the schema that `validateBody` ran is the source of truth. */
  validatedBody<T>(): T {
    return this.response.locals.body as T;
  }

  setValidatedParams(params: unknown): void {
    this.response.locals.params = params;
  }

  /** The caller asserts the type; the schema that `validateParams` ran is the source of truth. */
  validatedParams<T>(): T {
    return this.response.locals.params as T;
  }

  setValidatedQuery(query: unknown): void {
    this.response.locals.query = query;
  }

  /** The caller asserts the type; the schema that `validateQuery` ran is the source of truth. */
  validatedQuery<T>(): T {
    return this.response.locals.query as T;
  }

  get expectedHouseholdId(): string | undefined {
    return this.response.locals.expectedHouseholdId as string | undefined;
  }

  set expectedHouseholdId(id: string | undefined) {
    this.response.locals.expectedHouseholdId = id;
  }
}
