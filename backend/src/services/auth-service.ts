import { createHmac, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import type { IUser } from "../models/user";
import type { IUserRepository } from "../repositories/user-repository";

const scrypt = promisify(scryptCallback);
const dummyHash = `scrypt$${"00".repeat(16)}$${"00".repeat(64)}`;
export const sessionSeconds = 7 * 24 * 60 * 60;
export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(12).max(1024);
export const createUserSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(200),
  role: z.enum(["admin", "member"]),
  householdId: z.uuid().nullable(),
});

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt}$${key.toString("hex")}`;
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, key, extra] = encoded.split("$");
  const valid = algorithm === "scrypt" && /^[0-9a-f]{32}$/.test(salt ?? "") &&
    /^[0-9a-f]{128}$/.test(key ?? "") && extra === undefined;
  const [, safeSalt, safeKey] = (valid ? encoded : dummyHash).split("$");
  const derived = await scrypt(password, safeSalt, 64) as Buffer;
  return valid && timingSafeEqual(derived, Buffer.from(safeKey, "hex"));
}

const sessionSchema = z.object({ id: z.uuid(), exp: z.number().int().positive() }).strict();

export class AuthService {
  constructor(private readonly repository: IUserRepository, private readonly sessionSecret: string) {}

  private sign(payload: string): Buffer {
    return createHmac("sha256", this.sessionSecret).update(payload).digest();
  }

  async createUser(input: z.input<typeof createUserSchema>): Promise<IUser> {
    const data = createUserSchema.parse(input);
    const { password, ...user } = data;
    return this.repository.create({ ...user, id: randomUUID(), passwordHash: await hashPassword(password) });
  }

  async login(email: string, password: string): Promise<{ user: IUser; token: string } | null> {
    const parsedEmail = emailSchema.safeParse(email);
    const credentials = parsedEmail.success ? await this.repository.findByEmail(parsedEmail.data) : null;
    const valid = await verifyPassword(password, credentials?.passwordHash ?? dummyHash);
    if (!credentials || !valid) return null;
    const payload = Buffer.from(JSON.stringify({ id: credentials.user.id, exp: Math.floor(Date.now() / 1000) + sessionSeconds })).toString("base64url");
    const token = `${payload}.${this.sign(payload).toString("base64url")}`;
    return { user: credentials.user, token };
  }

  async currentUser(token: string): Promise<IUser | null> {
    if (token.length > 1024) return null;
    const parts = token.split(".");
    if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) return null;
    const signature = Buffer.from(parts[1], "base64url");
    const expected = this.sign(parts[0]);
    if (signature.length !== expected.length || signature.toString("base64url") !== parts[1] ||
        !timingSafeEqual(signature, expected)) return null;
    try {
      const payload = Buffer.from(parts[0], "base64url");
      if (payload.toString("base64url") !== parts[0]) return null;
      const parsed = sessionSchema.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(payload)));
      if (!parsed.success || parsed.data.exp <= Math.floor(Date.now() / 1000)) return null;
      return this.repository.findById(parsed.data.id);
    } catch {
      return null;
    }
  }
}
