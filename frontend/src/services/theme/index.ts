import { EnvironmentService } from "../environment";
import { ThemeService } from "./ThemeService";

const themeService = new ThemeService(
  localStorage,
  location.search,
  EnvironmentService.getDefaultTheme(),
);

export { themeService as ThemeService };
export { THEME_STORAGE_KEY } from "./ThemeService";
