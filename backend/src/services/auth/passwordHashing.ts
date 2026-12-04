import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);

/** Verified against when the account does not exist, so timing does not reveal it. */
export const dummyHash = `scrypt$${"00".repeat(16)}$${"00".repeat(64)}`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  encoded: string,
): Promise<boolean> {
  const [algorithm, salt, key, extra] = encoded.split("$");
  const valid =
    algorithm === "scrypt" &&
    /^[0-9a-f]{32}$/.test(salt ?? "") &&
    /^[0-9a-f]{128}$/.test(key ?? "") &&
    extra === undefined;
  const [, safeSalt, safeKey] = (valid ? encoded : dummyHash).split("$");
  const derived = (await scrypt(password, safeSalt, 64)) as Buffer;
  return valid && timingSafeEqual(derived, Buffer.from(safeKey, "hex"));
}
