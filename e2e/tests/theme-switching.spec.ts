import { expect, test, type Page } from "@playwright/test";

const previewURL = "http://localhost:4173";

function themeAttributes(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return {
      palette: root.dataset.palette,
      scheme: root.dataset.scheme,
      colorScheme: root.style.colorScheme,
    };
  });
}

test("applies Aurora before first paint and migrates a saved Classic choice", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => {
    localStorage.setItem(
      "hh.theme",
      JSON.stringify({ theme: "classic", scheme: "dark" }),
    );
    // Record the attributes as the body is created: after theme-boot.js, before the app's scripts paint.
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      const root = document.documentElement;
      sessionStorage.setItem(
        "first-paint-theme",
        JSON.stringify({
          palette: root.dataset.palette,
          scheme: root.dataset.scheme,
          colorScheme: root.style.colorScheme,
        }),
      );
    }).observe(document, { childList: true, subtree: true });
  });

  await page.goto(`${previewURL}/login`);

  const firstPaint = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("first-paint-theme") ?? "null"),
  );
  expect(firstPaint).toEqual({
    palette: "volt",
    scheme: "dark",
    colorScheme: "dark",
  });
  await expect
    .poll(() =>
      page.evaluate(
        () => getComputedStyle(document.documentElement).backgroundColor,
      ),
    )
    .toBe("rgb(13, 18, 23)");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("hh.theme")))
    .toBe(JSON.stringify({ theme: "aurora", scheme: "dark" }));
});

test("falls back to Aurora and the system scheme for an unknown saved theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() =>
    localStorage.setItem(
      "hh.theme",
      JSON.stringify({ theme: "neon", scheme: "light" }),
    ),
  );

  await page.goto(`${previewURL}/login`);

  expect(await themeAttributes(page)).toMatchObject({
    palette: "volt",
    scheme: "dark",
    colorScheme: "light dark",
  });
});

// [text token, background token, minimum ratio]: 4.5 for text, 3 for icons, rings and control edges.
const contrastPairs: [string, string, number][] = [
  ["text", "background", 4.5],
  ["text", "surface", 4.5],
  ["text-muted", "surface", 4.5],
  ["text-muted", "background", 4.5],
  ["link", "surface", 4.5],
  ["link", "background", 4.5],
  ["text", "surface-sunken", 4.5],
  ["on-accent", "accent", 4.5],
  ["on-selected", "selected", 4.5],
  ["on-done", "done", 3],
  ["text", "selected-soft", 4.5],
  ["text", "highlight", 4.5],
  ["toast-text", "toast-surface", 4.5],
  ["toast-action", "toast-surface", 4.5],
  ["toast-muted", "toast-surface", 3],
  ["on-danger", "danger", 4.5],
  ["danger", "surface", 4.5],
  ["error-text", "error-surface", 4.5],
  ["reward-text", "reward-surface", 4.5],
  ["nav-text", "nav-surface", 4.5],
  ["nav-active", "nav-surface", 3],
  ["on-hero", "hero-surface", 4.5],
  ["hero-label", "hero-surface", 4.5],
  ["focus", "background", 3],
  ["check-border", "surface", 3],
  ["now", "background", 3],
  ["structure", "surface", 3],
  ...[1, 2, 3, 4, 5, 6].map((n): [string, string, number] => [
    `on-member-${n}`,
    `member-${n}`,
    4.5,
  ]),
];

test("every palette's colour roles meet their contrast targets", async ({
  page,
}) => {
  await page.goto(`${previewURL}/login`);

  const failures = await page.evaluate((pairs) => {
    type Rgba = [number, number, number, number];
    const probe = document.createElement("div");
    document.body.append(probe);
    const resolve = (token: string): Rgba => {
      probe.style.backgroundColor = `var(--color-${token})`;
      const value = getComputedStyle(probe).backgroundColor;
      const [r, g, b, a = 1] = value.match(/[\d.]+/g)!.map(Number);
      // color-mix() serialises as color(srgb r g b / a) with 0-1 channels.
      return value.startsWith("color(")
        ? [r * 255, g * 255, b * 255, a]
        : [r, g, b, a];
    };
    const over = (top: Rgba, base: Rgba): Rgba => [
      ...([0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])) as [
        number,
        number,
        number,
      ]),
      1,
    ];
    const luminance = (color: Rgba) => {
      const [r, g, b] = color
        .slice(0, 3)
        .map((channel) => channel / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: Rgba, b: Rgba) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };

    const root = document.documentElement;
    const found: string[] = [];
    for (const palette of ["volt", "prism"]) {
      for (const scheme of ["light", "dark"]) {
        root.dataset.palette = palette;
        root.dataset.scheme = scheme;
        root.style.colorScheme = scheme;
        const canvas: Rgba =
          scheme === "dark" ? [0, 0, 0, 1] : [255, 255, 255, 1];
        const pageColor = over(resolve("background"), canvas);
        const surface = over(resolve("surface"), pageColor);
        // Tints and sunken rows sit on a surface; everything else on the page.
        const tinted = ["surface-sunken", "selected-soft", "highlight"];
        for (const [text, background, minimum] of pairs) {
          const back = over(
            resolve(background),
            tinted.includes(background) ? surface : pageColor,
          );
          const contrast = ratio(over(resolve(text), back), back);
          if (contrast < minimum) {
            found.push(
              `${palette} ${scheme}: ${text} on ${background} is ${contrast.toFixed(2)}, needs ${minimum}`,
            );
          }
        }
      }
    }
    return found;
  }, contrastPairs);

  expect(failures).toEqual([]);
});

test("picks each theme and mode in settings and keeps them on this device", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  await page.getByLabel("Email").fill("alex@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();

  const appearance = page.getByRole("region", { name: "Appearance" });
  const themes = appearance.getByRole("radio");
  // evaluateAll doesn't wait, so wait for the lazily loaded page first.
  await expect(themes.first()).toBeVisible();
  const names = await themes.evaluateAll((inputs) =>
    inputs.map((input) => (input as HTMLInputElement).value),
  );
  expect(names).toEqual(["aurora", "aurora-prism"]);

  // The radios are visually hidden; people pick the labelled swatch.
  const pick = (name: string) =>
    appearance
      .locator("label", { has: page.locator(`input[value="${name}"]`) })
      .click();

  for (const name of names) {
    await pick(name);
    await expect(appearance.locator(`input[value="${name}"]`)).toBeChecked();
    const palette = name === "aurora" ? "volt" : "prism";
    expect(await themeAttributes(page)).toMatchObject({ palette });
    await page.reload();
    await expect(appearance.locator(`input[value="${name}"]`)).toBeChecked();
    expect(await themeAttributes(page)).toMatchObject({ palette });
  }

  await appearance.getByRole("button", { name: "Dark" }).click();
  expect(await themeAttributes(page)).toMatchObject({
    scheme: "dark",
    colorScheme: "dark",
  });
  await page.reload();
  await expect(
    appearance.getByRole("button", { name: "Dark" }),
  ).toHaveAttribute("aria-pressed", "true");

  await appearance.getByRole("button", { name: "System" }).click();
  expect(await themeAttributes(page)).toMatchObject({
    scheme: "light",
    colorScheme: "light dark",
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect
    .poll(() => themeAttributes(page).then((theme) => theme.scheme))
    .toBe("dark");

  await pick("aurora");
});
