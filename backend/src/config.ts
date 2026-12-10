import { z } from "zod";

const configSchema = z.object({
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  // Encrypts stored secrets such as calendar feed addresses: 32 bytes as 64 hex characters.
  CREDENTIALS_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  COOKIE_SECURE: z.enum(["true", "false"]).default("false"),
  // Number of reverse proxies in front of the API whose X-Forwarded-For is trusted.
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
});

export type AppConfig = ReturnType<typeof readConfig>;

export function readConfig(environment: NodeJS.ProcessEnv = process.env) {
  const parsed = configSchema.safeParse(environment);
  if (!parsed.success) {
    throw new Error(
      `Invalid configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  }
  return {
    databaseUrl: parsed.data.DATABASE_URL,
    sessionSecret: parsed.data.SESSION_SECRET,
    credentialsKey: parsed.data.CREDENTIALS_KEY,
    port: parsed.data.PORT,
    cookieSecure: parsed.data.COOKIE_SECURE === "true",
    trustProxyHops: parsed.data.TRUST_PROXY,
  };
}
