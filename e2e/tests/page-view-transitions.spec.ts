import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("main pages slide in the direction of tab navigation", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/");
  const today = page.getByRole("region", { name: "Today" });
  await expect(today.getByRole("checkbox").first()).toBeVisible();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");

  async function pageSlides(
    destination: string,
    expected: string,
    expectCachedHome = false,
  ): Promise<void> {
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
    await page.getByRole("link", { name: destination, exact: true }).click();

    const slide = await page.waitForFunction(() => {
      const animations = document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation);
      const pageSlide = animations.find(
        (animation) =>
          (animation.effect as KeyframeEffect | null)?.pseudoElement ===
            "::view-transition-new(app-main)" &&
          animation.animationName.startsWith("slide-from-"),
      );
      if (!pageSlide) return false;
      return {
        name: pageSlide.animationName,
        outgoingDisplay: getComputedStyle(
          document.documentElement,
          "::view-transition-old(app-main)",
        ).display,
        competingAnimations: animations
          .map(
            (animation) =>
              (animation.effect as KeyframeEffect | null)?.pseudoElement,
          )
          .filter(
            (part) =>
              part?.startsWith("::view-transition-") &&
              !part.endsWith("(app-main)") &&
              !part.endsWith("(root)"),
          ),
      };
    });

    expect(await slide.jsonValue()).toEqual({
      name: expected,
      outgoingDisplay: "none",
      competingAnimations: [],
    });
    if (expectCachedHome) {
      await expect(today.getByRole("checkbox").first()).toBeVisible();
      await expect(page.locator("main [role='status']")).toHaveCount(0);
    }
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await page.waitForFunction(
      () =>
        !document
          .getAnimations()
          .some((animation) =>
            (
              animation.effect as KeyframeEffect | null
            )?.pseudoElement?.startsWith("::view-transition"),
          ),
    );
  }

  await pageSlides("Calendar", "slide-from-end");
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();

  await pageSlides("Home", "slide-from-start", true);
  await expect(
    page.getByRole("heading", { name: "Welcome home." }),
  ).toBeVisible();
});
