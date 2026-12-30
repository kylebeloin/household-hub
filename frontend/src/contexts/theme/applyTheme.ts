import { ColorScheme, themeOption, type ITheme } from "../../models";

const darkQuery = "(prefers-color-scheme: dark)";

/** Writes the theme attributes on `<html>`, as theme-boot.js does before first paint. */
export function applyTheme({ theme, scheme }: ITheme) {
  const root = document.documentElement;
  const dark =
    scheme === ColorScheme.Dark ||
    (scheme === ColorScheme.System && matchMedia(darkQuery).matches);
  root.dataset.palette = themeOption(theme).palette;
  root.dataset.scheme = dark ? "dark" : "light";
  root.style.colorScheme =
    scheme === ColorScheme.System ? "light dark" : scheme;
  const background = getComputedStyle(root).backgroundColor;
  for (const meta of document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )) {
    meta.content = background;
  }
}

/** Re-applies a system-following theme when the system switches between light and dark. */
export function watchSystemScheme(theme: ITheme): () => void {
  if (theme.scheme !== ColorScheme.System) return () => {};
  const query = matchMedia(darkQuery);
  const update = () => applyTheme(theme);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
