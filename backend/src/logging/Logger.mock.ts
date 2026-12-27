import { Logger } from "./Logger";
import { LogFormat, LogLevel } from "./LogLevel";

/** Records every event (debug and up) through the real serializer, so tests see exactly what would be written. */
export class MockLogger extends Logger {
  constructor(private readonly lines: string[] = []) {
    super({
      level: LogLevel.debug,
      format: LogFormat.json,
      base: { "service.name": "test" },
      write: (line) => lines.push(line),
    });
  }

  /** Everything written so far, for "never logs X" assertions. */
  get output(): string {
    return this.lines.join("");
  }

  get entries(): Record<string, unknown>[] {
    return this.lines.map(
      (line) => JSON.parse(line) as Record<string, unknown>,
    );
  }

  find(event: string): Record<string, unknown>[] {
    return this.entries.filter((entry) => entry["event.name"] === event);
  }
}
