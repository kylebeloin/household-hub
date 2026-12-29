import {
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
  type PropsWithChildren,
} from "react";
import { themeOption, themeOptions } from "../../models";
import { ThemeService } from "../../services/theme";
import { applyTheme, watchSystemScheme } from "./applyTheme";
import { ThemeContext } from "./ThemeContext";

export function ThemeProvider({ children }: PropsWithChildren) {
  const theme = useSyncExternalStore(
    ThemeService.subscribe,
    ThemeService.getSnapshot,
  );

  useLayoutEffect(() => {
    applyTheme(theme);
    return watchSystemScheme(theme);
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      family: themeOption(theme.theme).family,
      options: themeOptions,
      setTheme: ThemeService.setTheme,
    }),
    [theme],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
