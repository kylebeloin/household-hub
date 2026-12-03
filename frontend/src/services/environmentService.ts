export type Environment = "development" | "production";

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
}
