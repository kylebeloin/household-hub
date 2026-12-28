import type { Environment } from "./Environment";

export class EnvironmentService {
  static getEnvironment(): Environment {
    return import.meta.env.PROD ? "production" : "development";
  }

  static isProduction(): boolean {
    return EnvironmentService.getEnvironment() === "production";
  }

  static isDevelopment(): boolean {
    return EnvironmentService.getEnvironment() === "development";
  }

  /** The theme id a device starts with; unset or unknown falls back to Classic. */
  static getDefaultTheme(): string | undefined {
    return import.meta.env.VITE_DEFAULT_THEME;
  }
}
