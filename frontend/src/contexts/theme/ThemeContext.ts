import { createContext } from "react";
import type { ITheme, themeOptions } from "../../models";

export interface IThemeContext {
  theme: ITheme;
  family: (typeof themeOptions)[number]["family"];
  /** The themes this build offers. */
  options: typeof themeOptions;
  setTheme: (theme: ITheme) => void;
}

export const ThemeContext = createContext<IThemeContext | null>(null);
