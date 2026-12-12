import { userSchema, type IUser } from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson, zodValidate } from "../../utils/validation";
import { SessionExpiredError, StaleContextError } from "../errors";
import { incorrectPasswordSchema } from "./userSchemas";

export class UserService {
  static async getCurrentUser(signal?: AbortSignal): Promise<IUser | null> {
    const response = await fetch("/api/auth/me", {
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (response.status === HttpStatus.Unauthorized) return null;
    if (response.status !== HttpStatus.Ok)
      throw new Error("Session request failed");
    return readJson(response, userSchema);
  }

  static async login(
    email: string,
    password: string,
    signal?: AbortSignal,
  ): Promise<IUser | null> {
    const bytes = new TextEncoder().encode(`${email}:${password}`);
    const credentials = btoa(
      Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""),
    );
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { Authorization: `Basic ${credentials}` },
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (response.status === HttpStatus.Unauthorized) return null;
    if (response.status !== HttpStatus.Ok)
      throw new Error("Login request failed");
    return readJson(response, userSchema);
  }

  static async logout(signal?: AbortSignal): Promise<void> {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) throw new Error("Logout request failed");
  }

  static async changePassword(
    expectedUserId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const response = await fetch("/api/auth/password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Expected-User-Id": expectedUserId,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
      credentials: "same-origin",
      cache: "no-store",
    });
    if (response.status === HttpStatus.Unauthorized) {
      const body: unknown = await response.json().catch(() => null);
      const [, error] = zodValidate(body, incorrectPasswordSchema);
      if (!error) return false;
      throw new SessionExpiredError("Session expired");
    }
    if (response.status === HttpStatus.Conflict)
      throw new StaleContextError("Session changed");
    if (response.status !== HttpStatus.NoContent)
      throw new Error("Password change failed");
    return true;
  }

  static async logoutAll(expectedUserId: string): Promise<void> {
    const response = await fetch("/api/auth/logout-all", {
      method: "POST",
      headers: { "X-Expected-User-Id": expectedUserId },
      credentials: "same-origin",
      cache: "no-store",
    });
    if (
      response.status === HttpStatus.Unauthorized ||
      response.status === HttpStatus.Conflict
    )
      throw new StaleContextError("Session changed");
    if (response.status !== HttpStatus.NoContent)
      throw new Error("Session revocation failed");
  }
}
