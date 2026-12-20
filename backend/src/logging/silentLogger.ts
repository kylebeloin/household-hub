import type { ILogger } from "./ILogger";

/** Discards everything; the default for classes constructed outside the composition root, such as in unit tests. */
export const silentLogger: ILogger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
  fatal: () => {},
  child: () => silentLogger,
  isEnabled: () => false,
};
