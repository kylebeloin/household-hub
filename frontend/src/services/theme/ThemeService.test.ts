/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { themeOptions, type ITheme } from "../../models";
import { THEME_STORAGE_KEY, ThemeService } from "./ThemeService";

function storageWith(value: string | null) {
  const saved = new Map<string, string>();
  if (value !== null) saved.set(THEME_STORAGE_KEY, value);
  return {
    saved,
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, item: string) => void saved.set(key, item),
  };
}

const classic: ITheme = { theme: "classic", scheme: "system" };

describe("ThemeService", () => {
  it.each([
    ["nothing", null],
    ["malformed JSON", "{"],
    ["an unknown theme", JSON.stringify({ theme: "neon", scheme: "dark" })],
    ["an unknown scheme", JSON.stringify({ theme: "classic", scheme: "dim" })],
  ])("falls back to Classic when storage holds %s", (_, value) => {
    const service = new ThemeService(storageWith(value), "", undefined);

    expect(service.getSnapshot()).toEqual(classic);
  });

  it("uses the configured default until the device saves a choice", () => {
    expect(
      new ThemeService(storageWith(null), "", "aurora").getSnapshot(),
    ).toEqual({ theme: "aurora", scheme: "system" });
  });

  it("ignores an unknown configured default", () => {
    const service = new ThemeService(storageWith(null), "", "neon");

    expect(service.getSnapshot()).toEqual(classic);
  });

  it("restores and saves the device's choice", () => {
    const storage = storageWith(null);
    new ThemeService(storage, "", undefined).setTheme({
      theme: "aurora",
      scheme: "dark",
    });

    expect(new ThemeService(storage, "", undefined).getSnapshot()).toEqual({
      theme: "aurora",
      scheme: "dark",
    });
  });

  it("previews a ?theme= value without saving it, and ignores unknown ones", () => {
    const storage = storageWith(
      JSON.stringify({ theme: "classic", scheme: "light" }),
    );

    expect(
      new ThemeService(storage, "?theme=aurora-prism", undefined).getSnapshot(),
    ).toEqual({ theme: "aurora-prism", scheme: "light" });
    expect(
      new ThemeService(storage, "?theme=neon", undefined).getSnapshot(),
    ).toEqual({ theme: "classic", scheme: "light" });
    expect(storage.saved.get(THEME_STORAGE_KEY)).toBe(
      JSON.stringify({ theme: "classic", scheme: "light" }),
    );
  });

  it("matches the themes the boot script applies before first paint", () => {
    const boot = readFileSync(
      join(__dirname, "../../../public/theme-boot.js"),
      "utf8",
    );
    const block = /var themes = \{([^}]*)\}/.exec(boot)?.[1] ?? "";
    const bootThemes = [
      ...block.matchAll(/([\w-]+|"[\w-]+"): \["(\w+)", "(\w+)"\]/g),
    ].map(([, id, family, palette]) => ({
      id: id.replaceAll('"', ""),
      family,
      palette,
    }));

    expect(bootThemes).toEqual(
      themeOptions.map(({ id, family, palette }) => ({ id, family, palette })),
    );
  });
});
