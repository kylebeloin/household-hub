import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import type { IUser } from "../../models/user";
import type { IUserRepository } from "../../repositories/user";
import { tryCatch } from "../../utils/tryCatch";
import { createUserSchema, emailSchema, sessionSchema } from "./authSchemas";
import type { IAuthService } from "./IAuthService";
import { dummyHash, hashPassword, verifyPassword } from "./passwordHashing";

export const sessionSeconds = 604800;

export class AuthService implements IAuthService {
  constructor(
    private readonly repository: IUserRepository,
    private readonly sessionSecret: string,
  ) {}

  private sign(payload: string): Buffer {
    return createHmac("sha256", this.sessionSecret).update(payload).digest();
  }

  async createUser(input: z.input<typeof createUserSchema>): Promise<IUser> {
    const data = createUserSchema.parse(input);
    const { password, ...user } = data;
    return this.repository.create({
      ...user,
      id: randomUUID(),
      passwordHash: await hashPassword(password),
    });
  }

  async login(email: string, password: string) {
    const parsedEmail = emailSchema.safeParse(email);
    const credentials = parsedEmail.success
      ? await this.repository.findByEmail(parsedEmail.data)
      : null;
    const valid = await verifyPassword(
      password,
      credentials?.passwordHash ?? dummyHash,
    );
    if (!credentials || !valid) return null;
    const expiresAt = Math.floor(Date.now() / 1000) + sessionSeconds;
    const payload = Buffer.from(
      JSON.stringify({
        id: credentials.user.id,
        exp: expiresAt,
        version: credentials.sessionVersion,
      }),
    ).toString("base64url");
    const token = `${payload}.${this.sign(payload).toString("base64url")}`;
    return { user: credentials.user, token, expiresAt };
  }

  async currentSession(token: string) {
    if (token.length > 1024) return null;
    const parts = token.split(".");
    if (
      parts.length !== 2 ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
    )
      return null;
    const signature = Buffer.from(parts[1], "base64url");
    const expected = this.sign(parts[0]);
    if (
      signature.length !== expected.length ||
      signature.toString("base64url") !== parts[1] ||
      !timingSafeEqual(signature, expected)
    )
      return null;
    const payload = Buffer.from(parts[0], "base64url");
    if (payload.toString("base64url") !== parts[0]) return null;
    const [json, error] = tryCatch<unknown>(() =>
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(payload)),
    );
    if (error) return null;
    const parsed = sessionSchema.safeParse(json);
    if (!parsed.success || parsed.data.exp <= Math.floor(Date.now() / 1000))
      return null;
    const user = await this.repository.findSessionUser(
      parsed.data.id,
      parsed.data.version,
    );
    return user ? { user, expiresAt: parsed.data.exp } : null;
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const credentials = await this.repository.findCredentialsById(id);
    const valid = await verifyPassword(
      currentPassword,
      credentials?.passwordHash ?? dummyHash,
    );
    if (!credentials || !valid) return false;
    return this.repository.changePassword(
      id,
      credentials.passwordHash,
      await hashPassword(newPassword),
    );
  }

  async resetPassword(email: string, password: string): Promise<boolean> {
    return this.repository.resetPassword(
      emailSchema.parse(email),
      await hashPassword(password),
    );
  }

  async revokeSessions(id: string): Promise<void> {
    await this.repository.revokeSessions(id);
  }
}
