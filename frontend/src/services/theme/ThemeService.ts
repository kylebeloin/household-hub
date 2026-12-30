import {
  ColorScheme,
  defaultThemeId,
  isThemeId,
  themeSchema,
  type ITheme,
  type ThemeId,
} from "../../models";

export const THEME_STORAGE_KEY = "hh.theme";

/** Reads and saves the appearance chosen on this device. */
export class ThemeService {
  private readonly storage: Pick<Storage, "getItem" | "setItem">;
  private snapshot: ITheme;
  private readonly listeners = new Set<() => void>();

  constructor(
    storage: Pick<Storage, "getItem" | "setItem">,
    search: string,
    configuredDefault: string | undefined,
  ) {
    this.storage = storage;
    this.snapshot = this.read(search, configuredDefault);
  }

  readonly getSnapshot = (): ITheme => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly setTheme = (theme: ITheme): void => {
    this.snapshot = theme;
    this.save(theme);
    this.listeners.forEach((listener) => listener());
  };

  private save(theme: ITheme): void {
    try {
      this.storage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Private browsing can refuse storage; the theme still applies until reload.
    }
  }

  /** A `?theme=` value previews a theme without saving it. */
  private read(search: string, configuredDefault: string | undefined): ITheme {
    const fallback: ThemeId = isThemeId(configuredDefault)
      ? configuredDefault
      : defaultThemeId;
    const saved = this.readSaved();
    const override = new URLSearchParams(search).get("theme");
    return {
      theme: isThemeId(override) ? override : (saved?.theme ?? fallback),
      scheme: saved?.scheme ?? ColorScheme.System,
    };
  }

  private readSaved(): ITheme | null {
    try {
      const raw = this.storage.getItem(THEME_STORAGE_KEY);
      if (!raw) return null;
      const saved: unknown = JSON.parse(raw);
      if (
        saved &&
        typeof saved === "object" &&
        "theme" in saved &&
        saved.theme === "classic"
      ) {
        const migrated = themeSchema.safeParse({
          ...saved,
          theme: defaultThemeId,
        });
        if (!migrated.success) return null;
        this.save(migrated.data);
        return migrated.data;
      }
      const parsed = themeSchema.safeParse(saved);
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
}
