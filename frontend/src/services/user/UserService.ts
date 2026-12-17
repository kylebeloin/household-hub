import { userSchema, type IUser } from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson, zodValidate } from "../../utils/validation";
import {
  fetchWithNetworkError,
  SessionExpiredError,
  StaleContextError,
} from "../errors";
import {
  endsOfflineSession,
  setsOfflineUser,
  type IUserSession,
} from "../offline";
import { incorrectPasswordSchema } from "./userSchemas";

async function readSession(response: Response): Promise<IUserSession> {
  const expiry = Number(response.headers.get("X-Session-Expires-At"));
  return {
    user: await readJson(response, userSchema),
    expiresAt: Number.isSafeInteger(expiry) && expiry > 0 ? expiry : null,
  };
}

export class UserService {
  static async getCurrentUser(signal?: AbortSignal): Promise<IUser | null> {
    return (await UserService.lookupSession(signal))?.user ?? null;
  }

  @setsOfflineUser({ signal: (signal?: AbortSignal) => signal, restore: true })
  private static async lookupSession(
    signal?: AbortSignal,
  ): Promise<IUserSession | null> {
    const response = await fetchWithNetworkError("/api/auth/me", {
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (response.status === HttpStatus.Unauthorized) return null;
    if (response.status !== HttpStatus.Ok)
      throw new Error("Session request failed");
    return readSession(response);
  }

  static async login(
    email: string,
    password: string,
    signal?: AbortSignal,
  ): Promise<IUser | null> {
    return (
      (await UserService.createSession(email, password, signal))?.user ?? null
    );
  }

  @setsOfflineUser({
    signal: (_email: string, _password: string, signal?: AbortSignal) => signal,
  })
  private static async createSession(
    email: string,
    password: string,
    signal?: AbortSignal,
  ): Promise<IUserSession | null> {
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
    return readSession(response);
  }

  @endsOfflineSession()
  static async logout(signal?: AbortSignal): Promise<void> {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      signal,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) throw new Error("Logout request failed");
  }

  @endsOfflineSession((changed: boolean) => changed)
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

  @endsOfflineSession()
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
