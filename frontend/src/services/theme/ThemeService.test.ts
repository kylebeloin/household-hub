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

const aurora: ITheme = { theme: "aurora", scheme: "system" };

describe("ThemeService", () => {
  it.each([
    ["nothing", null],
    ["malformed JSON", "{"],
    ["an unknown theme", JSON.stringify({ theme: "neon", scheme: "dark" })],
    ["an unknown scheme", JSON.stringify({ theme: "classic", scheme: "dim" })],
  ])("falls back to Aurora when storage holds %s", (_, value) => {
    const service = new ThemeService(storageWith(value), "", undefined);

    expect(service.getSnapshot()).toEqual(aurora);
  });

  it("uses the configured default until the device saves a choice", () => {
    expect(
      new ThemeService(storageWith(null), "", "aurora-prism").getSnapshot(),
    ).toEqual({ theme: "aurora-prism", scheme: "system" });
  });

  it("ignores an unknown configured default", () => {
    const service = new ThemeService(storageWith(null), "", "neon");

    expect(service.getSnapshot()).toEqual(aurora);
  });

  it("migrates Classic to Aurora without persisting a preview or losing the scheme", () => {
    const storage = storageWith(
      JSON.stringify({ theme: "classic", scheme: "dark" }),
    );
    const preview = new ThemeService(storage, "?theme=aurora-prism", undefined);
    expect(preview.getSnapshot()).toEqual({
      theme: "aurora-prism",
      scheme: "dark",
    });
    expect(storage.saved.get(THEME_STORAGE_KEY)).toBe(
      JSON.stringify({ theme: "aurora", scheme: "dark" }),
    );
  });

  it("restores and saves the device's choice", () => {
    const storage = storageWith(null);
    new ThemeService(storage, "", undefined).setTheme({
      theme: "aurora-prism",
      scheme: "dark",
    });

    expect(new ThemeService(storage, "", undefined).getSnapshot()).toEqual({
      theme: "aurora-prism",
      scheme: "dark",
    });
  });

  it("previews a ?theme= value without saving it, and ignores unknown ones", () => {
    const storage = storageWith(
      JSON.stringify({ theme: "aurora", scheme: "light" }),
    );

    expect(
      new ThemeService(storage, "?theme=aurora-prism", undefined).getSnapshot(),
    ).toEqual({ theme: "aurora-prism", scheme: "light" });
    expect(
      new ThemeService(storage, "?theme=neon", undefined).getSnapshot(),
    ).toEqual({ theme: "aurora", scheme: "light" });
    expect(storage.saved.get(THEME_STORAGE_KEY)).toBe(
      JSON.stringify({ theme: "aurora", scheme: "light" }),
    );
  });

  it("matches the themes the boot script applies before first paint", () => {
    const boot = readFileSync(
      join(__dirname, "../../../public/theme-boot.js"),
      "utf8",
    );
    const block = /var themes = \{([^}]*)\}/.exec(boot)?.[1] ?? "";
    const bootThemes = [...block.matchAll(/([\w-]+|"[\w-]+"): "(\w+)"/g)].map(
      ([, id, palette]) => ({
        id: id.replaceAll('"', ""),
        palette,
      }),
    );

    expect(bootThemes).toEqual(
      themeOptions.map(({ id, palette }) => ({ id, palette })),
    );
  });
});
