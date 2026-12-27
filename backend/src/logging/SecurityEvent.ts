import type { LogFields } from "./ILogger";
import { LogScope } from "./LogScope";

/**
 * Security outcomes, named from the OWASP Logging Vocabulary
 * (`session_invalid` is ours: a tampered or malformed session cookie).
 */
export const SecurityEvent = {
  loginSuccess: "authn_login_success",
  loginFail: "authn_login_fail",
  /** This failure reached the limit; the next attempt is locked out. */
  loginFailMax: "authn_login_fail_max",
  loginLock: "authn_login_lock",
  passwordChange: "authn_password_change",
  passwordChangeFail: "authn_password_change_fail",
  tokenRevoked: "authn_token_revoked",
  sessionExpired: "session_expired",
  sessionInvalid: "session_invalid",
  authzFail: "authz_fail",
  authzChange: "authz_change",
  authzAdmin: "authz_admin",
  userCreated: "user_created",
} as const;

export type SecurityEvent = (typeof SecurityEvent)[keyof typeof SecurityEvent];

const suspicious: ReadonlySet<unknown> = new Set<SecurityEvent>([
  SecurityEvent.loginFail,
  SecurityEvent.loginFailMax,
  SecurityEvent.loginLock,
  SecurityEvent.passwordChangeFail,
  SecurityEvent.sessionInvalid,
  SecurityEvent.authzFail,
]);

/** Whether an event carrying this `security.event` should be written at warn. */
export function isSuspicious(event: unknown): boolean {
  return suspicious.has(event);
}

/**
 * Records a security outcome on the current unit of work's canonical event
 * (`http.request`, `cli.run`). Never pass an email, password or token.
 */
export function recordSecurityEvent(
  event: SecurityEvent,
  fields: LogFields = {},
): void {
  LogScope.annotate({
    "event.category": "security",
    "security.event": event,
    ...fields,
  });
}
