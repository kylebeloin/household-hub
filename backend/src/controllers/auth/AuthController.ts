import type { CookieOptions, Request, Response } from "express";
import { Controller, Get, Post, Protected } from "../../decorators";
import { RequestContext, HttpUnauthorized } from "../../http";
import { recordSecurityEvent, SecurityEvent } from "../../logging";
import {
  failedLoginLimit,
  validateBody,
  validateUserHeader,
} from "../../middleware";
import type { IUser } from "../../models/user";
import { sessionSeconds, type IAuthService } from "../../services/auth";
import { tryCatch } from "../../utils/tryCatch";
import { credentialsSchema, passwordChangeSchema } from "./schemas";
import { ICredentials } from "./types";

const sessionExpiryHeader = "X-Session-Expires-At";

function basicCredentials(header: string | undefined): ICredentials | null {
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(header ?? "");
  if (!match || match[1].length > 4096) return null;
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.toString("base64") !== match[1]) return null;
  const [decoded, error] = tryCatch(() =>
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  if (error) return null;
  const separator = decoded.indexOf(":");
  if (separator < 0) return null;
  const result = credentialsSchema.safeParse({
    email: decoded.slice(0, separator),
    password: decoded.slice(separator + 1),
  });
  return result.success ? result.data : null;
}

@Controller("/api/auth")
export class AuthController {
  private readonly cookieOptions: CookieOptions;
  // Per instance so each composed app (and test) has its own counters.
  readonly loginLimit = failedLoginLimit();
  readonly passwordLimit = failedLoginLimit();

  constructor(
    private readonly auth: IAuthService,
    cookieSecure = false,
  ) {
    this.cookieOptions = {
      httpOnly: true,
      sameSite: "lax",
      secure: cookieSecure,
      path: "/",
    };
  }

  @Post("/login", (controller: AuthController) => [controller.loginLimit])
  async login(request: Request, response: Response): Promise<IUser> {
    const credentials = basicCredentials(request.get("authorization"));
    if (!credentials) {
      recordSecurityEvent(SecurityEvent.loginFail, {
        "security.reason": "malformed",
      });
    }
    const result = credentials
      ? await this.auth.login(credentials.email, credentials.password)
      : null;
    if (!result) throw new HttpUnauthorized();
    response.cookie("session", result.token, {
      ...this.cookieOptions,
      maxAge: sessionSeconds * 1000,
    });
    response.set(sessionExpiryHeader, String(result.expiresAt));
    return result.user;
  }

  @Get("/me")
  @Protected()
  me(): IUser {
    const { response, session } = RequestContext.current;
    response.set(sessionExpiryHeader, String(session.expiresAt));
    return session.user;
  }

  @Post("/password", (controller: AuthController) => [
    validateUserHeader,
    controller.passwordLimit,
    validateBody(passwordChangeSchema),
  ])
  @Protected()
  async changePassword(_request: Request, response: Response): Promise<void> {
    const { currentPassword, newPassword } =
      RequestContext.current.validatedBody<{
        currentPassword: string;
        newPassword: string;
      }>();
    if (
      !(await this.auth.changePassword(
        RequestContext.current.user.id,
        currentPassword,
        newPassword,
      ))
    )
      throw new HttpUnauthorized(
        "Current password is incorrect",
        "INCORRECT_CURRENT_PASSWORD",
      );
    response.clearCookie("session", this.cookieOptions);
  }

  @Post("/logout-all", [validateUserHeader])
  @Protected()
  async logoutAll(_request: Request, response: Response): Promise<void> {
    await this.auth.revokeSessions(RequestContext.current.user.id);
    response.clearCookie("session", this.cookieOptions);
  }

  @Post("/logout")
  logout(_request: Request, response: Response): void {
    response.clearCookie("session", this.cookieOptions);
  }
}
