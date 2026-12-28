import {
  ColorScheme,
  themeOption,
  type ITheme,
  type ThemeId,
} from "../../models";

const darkQuery = "(prefers-color-scheme: dark)";

// index.html's theme-color values suit Classic; other themes take their page background.
let classicThemeColors: string[] | null = null;

function updateThemeColor(theme: ThemeId) {
  const metas = [
    ...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
  ];
  classicThemeColors ??= metas.map((meta) => meta.content);
  const background =
    theme === "classic"
      ? null
      : getComputedStyle(document.documentElement).backgroundColor;
  metas.forEach((meta, index) => {
    meta.content = background ?? classicThemeColors![index];
  });
}

/** Writes the theme attributes on `<html>`, as theme-boot.js does before first paint. */
export function applyTheme({ theme, scheme }: ITheme) {
  const root = document.documentElement;
  const { family, palette } = themeOption(theme);
  const dark =
    scheme === ColorScheme.Dark ||
    (scheme === ColorScheme.System && matchMedia(darkQuery).matches);
  root.dataset.themeFamily = family;
  root.dataset.palette = palette;
  root.dataset.scheme = dark ? "dark" : "light";
  root.style.colorScheme =
    scheme === ColorScheme.System ? "light dark" : scheme;
  updateThemeColor(theme);
}

/** Re-applies a system-following theme when the system switches between light and dark. */
export function watchSystemScheme(theme: ITheme): () => void {
  if (theme.scheme !== ColorScheme.System) return () => {};
  const query = matchMedia(darkQuery);
  const update = () => applyTheme(theme);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
