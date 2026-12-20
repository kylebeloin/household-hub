import type { LogFields } from "./LogFields";

const maxMessage = 300;
const maxStack = 1500;

/** Returns bounded error details; LogService redacts values before transport. */
export function errorFields(error: unknown): LogFields {
  if (!(error instanceof Error)) return { "error.type": typeof error };
  return {
    "error.type": error.name,
    "error.message": error.message.slice(0, maxMessage),
    "exception.stacktrace": error.stack?.slice(0, maxStack),
  };
}
