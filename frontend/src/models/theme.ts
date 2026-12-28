import { z } from "zod";

export const ColorScheme = {
  System: "system",
  Light: "light",
  Dark: "dark",
} as const;

export type ColorScheme = (typeof ColorScheme)[keyof typeof ColorScheme];

/** A theme the picker offers: a structure family with a colour palette. */
export interface IThemeOption {
  id: string;
  name: string;
  /** `data-theme-family`: structure tokens and family-scoped component rules. */
  family: string;
  /** `data-palette`: colour tokens. */
  palette: string;
}

// Keep in step with `themes` in public/theme-boot.js, which applies them before first paint.
export const themeOptions = [
  { id: "classic", name: "Classic", family: "classic", palette: "classic" },
  { id: "aurora", name: "Aurora", family: "classic", palette: "volt" },
  {
    id: "aurora-prism",
    name: "Aurora Prism",
    family: "classic",
    palette: "prism",
  },
] as const satisfies readonly IThemeOption[];

export type ThemeId = (typeof themeOptions)[number]["id"];

export const defaultThemeId: ThemeId = "classic";

/** The appearance chosen on this device. */
export interface ITheme {
  theme: ThemeId;
  scheme: ColorScheme;
}

export function isThemeId(value: unknown): value is ThemeId {
  return themeOptions.some((option) => option.id === value);
}

export function themeOption(id: ThemeId): IThemeOption {
  return themeOptions.find((option) => option.id === id) ?? themeOptions[0];
}

export const themeSchema = z.object({
  theme: z.custom<ThemeId>(isThemeId),
  scheme: z.enum(ColorScheme),
}) satisfies z.ZodType<ITheme>;
