import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { z } from "zod";
import { recordSecurityEvent, SecurityEvent } from "../../logging";
import type { IUser } from "../../models/user";
import type { IUserRepository } from "../../repositories/user";
import { tryCatch } from "../../utils/tryCatch";
import { createUserSchema, emailSchema, sessionSchema } from "./authSchemas";
import type { IAuthService } from "./IAuthService";
import { dummyHash, hashPassword, verifyPassword } from "./passwordHashing";

export const sessionSeconds = 604800;

type ISessionClaims = z.infer<typeof sessionSchema>;

/** Why a session cookie was refused; `malformed` and `bad_signature` suggest tampering. */
const SessionRejection = {
  malformed: "malformed",
  badSignature: "bad_signature",
  expired: "expired",
} as const;

type SessionRejection =
  (typeof SessionRejection)[keyof typeof SessionRejection];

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
    const created = await this.repository.create({
      ...user,
      id: randomUUID(),
      passwordHash: await hashPassword(password),
    });
    recordSecurityEvent(SecurityEvent.userCreated, {
      "app.target_user.id": created.id,
      "app.target_user.role": created.role,
    });
    return created;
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
    if (!credentials || !valid) {
      recordSecurityEvent(SecurityEvent.loginFail, {
        "security.reason": credentials ? "bad_password" : "unknown_user",
        ...(credentials && { "app.user.id": credentials.user.id }),
      });
      return null;
    }
    recordSecurityEvent(SecurityEvent.loginSuccess, {
      "app.user.id": credentials.user.id,
    });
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

  /** Records why a presented cookie was refused; no cookie at all is not an event. */
  async currentSession(token: string) {
    if (!token) return null;
    const claims = this.verify(token);
    if (typeof claims === "string") {
      recordSecurityEvent(
        claims === SessionRejection.expired
          ? SecurityEvent.sessionExpired
          : SecurityEvent.sessionInvalid,
        { "security.reason": claims },
      );
      return null;
    }
    const user = await this.repository.findSessionUser(
      claims.id,
      claims.version,
    );
    if (!user) {
      // A stale session version: the user signed out everywhere, changed
      // their password, changed role or left the household.
      recordSecurityEvent(SecurityEvent.sessionExpired, {
        "security.reason": "revoked",
        "app.user.id": claims.id,
      });
      return null;
    }
    return { user, expiresAt: claims.exp };
  }

  private verify(token: string): ISessionClaims | SessionRejection {
    if (token.length > 1024) return SessionRejection.malformed;
    const parts = token.split(".");
    if (
      parts.length !== 2 ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
    )
      return SessionRejection.malformed;
    const signature = Buffer.from(parts[1], "base64url");
    const expected = this.sign(parts[0]);
    if (
      signature.length !== expected.length ||
      signature.toString("base64url") !== parts[1] ||
      !timingSafeEqual(signature, expected)
    )
      return SessionRejection.badSignature;
    const payload = Buffer.from(parts[0], "base64url");
    if (payload.toString("base64url") !== parts[0])
      return SessionRejection.malformed;
    const [json, error] = tryCatch<unknown>(() =>
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(payload)),
    );
    if (error) return SessionRejection.malformed;
    const parsed = sessionSchema.safeParse(json);
    if (!parsed.success) return SessionRejection.malformed;
    return parsed.data.exp <= Math.floor(Date.now() / 1000)
      ? SessionRejection.expired
      : parsed.data;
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
    if (!credentials || !valid) {
      recordSecurityEvent(SecurityEvent.passwordChangeFail, {
        "security.reason": "bad_password",
      });
      return false;
    }
    const changed = await this.repository.changePassword(
      id,
      credentials.passwordHash,
      await hashPassword(newPassword),
    );
    recordSecurityEvent(
      changed ? SecurityEvent.passwordChange : SecurityEvent.passwordChangeFail,
      changed ? {} : { "security.reason": "changed_concurrently" },
    );
    return changed;
  }

  /** For the operator CLI; revokes every session of the account. */
  async resetPassword(email: string, password: string): Promise<boolean> {
    const reset = await this.repository.resetPassword(
      emailSchema.parse(email),
      await hashPassword(password),
    );
    if (reset) {
      recordSecurityEvent(SecurityEvent.passwordChange, {
        "security.reason": "operator_reset",
      });
    }
    return reset;
  }

  async revokeSessions(id: string): Promise<void> {
    await this.repository.revokeSessions(id);
    recordSecurityEvent(SecurityEvent.tokenRevoked, {
      "security.reason": "sign_out_everywhere",
    });
  }
}
