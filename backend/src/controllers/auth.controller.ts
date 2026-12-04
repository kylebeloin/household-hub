import type { CookieOptions, Request, Response } from "express";
import { z } from "zod";
import { Controller, Get, Post } from "../decorators";
import { currentUser, HttpErrors } from "../http";
import { requireAuth } from "../middleware";
import type { IUser } from "../models/user";
import { sessionSeconds } from "../services/auth";
import type { IAuthService, Middleware } from "../types";

const credentialsSchema = z.object({
  email: z.string().max(254),
  password: z.string().min(1).max(1024),
});

function basicCredentials(
  header: string | undefined,
): z.infer<typeof credentialsSchema> | null {
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(header ?? "");
  if (!match || match[1].length > 4096) return null;
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.toString("base64") !== match[1]) return null;
  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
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
  readonly authenticate: Middleware;
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly auth: IAuthService,
    cookieSecure = false,
  ) {
    this.authenticate = requireAuth(auth);
    this.cookieOptions = {
      httpOnly: true,
      sameSite: "lax",
      secure: cookieSecure,
      path: "/",
    };
  }

  @Post("/login")
  async login(request: Request, response: Response): Promise<IUser> {
    const credentials = basicCredentials(request.get("authorization"));
    const result = credentials
      ? await this.auth.login(credentials.email, credentials.password)
      : null;
    if (!result) throw HttpErrors.unauthorized();
    response.cookie("session", result.token, {
      ...this.cookieOptions,
      maxAge: sessionSeconds * 1000,
    });
    return result.user;
  }

  @Get<AuthController>("/me", (controller) => [controller.authenticate])
  me(_request: Request, response: Response): IUser {
    return currentUser(response);
  }

  @Post("/logout")
  logout(_request: Request, response: Response): void {
    response.clearCookie("session", this.cookieOptions);
  }
}
