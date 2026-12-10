import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const algorithm = "aes-256-gcm";
const ivBytes = 12;
const tagBytes = 16;

/** Encrypts small secrets at rest with AES-256-GCM: `iv | tag | ciphertext`. */
export class SecretBox {
  private readonly key: Buffer;

  /** `key` is 32 bytes as 64 hex characters. */
  constructor(key: string) {
    this.key = Buffer.from(key, "hex");
    if (this.key.length !== 32) throw new Error("Invalid credentials key");
  }

  seal(plaintext: string): Buffer {
    const iv = randomBytes(ivBytes);
    const cipher = createCipheriv(algorithm, this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
  }

  /** Throws when the data was altered or sealed with another key. */
  open(sealed: Buffer): string {
    const iv = sealed.subarray(0, ivBytes);
    const tag = sealed.subarray(ivBytes, ivBytes + tagBytes);
    const decipher = createDecipheriv(algorithm, this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(sealed.subarray(ivBytes + tagBytes)),
      decipher.final(),
    ]).toString("utf8");
  }
}
