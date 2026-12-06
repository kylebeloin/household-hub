import { userSchema, type IUser } from "../../models";
import { HttpStatus } from "../../utils/http";
import { zodValidate } from "../../utils/validation";

async function readUser(response: Response): Promise<IUser> {
  const [user, error] = zodValidate(await response.json(), userSchema);
  if (error) throw error;
  return user;
}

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
    return readUser(response);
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
    return readUser(response);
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
}
