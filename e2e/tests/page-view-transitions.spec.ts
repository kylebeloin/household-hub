import { expect, test, type Page } from "@playwright/test";
import { mockHousehold } from "./helpers/mockHousehold.js";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("the calendar underline slides from Agenda to Day without moving the labels", async ({
  page,
}) => {
  await mockHousehold(page);
  await page.goto("/calendar");
  await expect(page.getByText("Dentist", { exact: true })).toBeVisible();
  const views = page.getByRole("group", { name: "View" });
  const labelPositions = () =>
    views.getByRole("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const range = document.createRange();
        range.selectNodeContents(button);
        return range.getBoundingClientRect().left;
      }),
    );
  const before = await labelPositions();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  await views.getByRole("button", { name: "Day", exact: true }).click();
  const slide = await page.waitForFunction(() => {
    for (const { effect } of document.getAnimations()) {
      if (
        effect instanceof KeyframeEffect &&
        effect.pseudoElement ===
          "::view-transition-group(calendar-view-indicator)"
      ) {
        return effect
          .getKeyframes()
          .map((frame) => new DOMMatrix(String(frame.transform)).m41);
      }
    }
    return false;
  });
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  expect(await slide.jsonValue()).toEqual([
    expect.closeTo(before[3], 0),
    expect.closeTo(before[0], 0),
  ]);
  expect(await labelPositions()).toEqual(before);
});

test("main pages slide in the direction of tab navigation", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/calendar");
  const week = page.getByRole("navigation", { name: "Agenda week" });
  await expect(week.getByRole("button").first()).toBeEnabled();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");

  async function pageSlides(
    destination: string,
    expected: string,
    expectCachedCalendar = false,
  ): Promise<void> {
    await page.waitForFunction(
      () => !document.documentElement.matches(":active-view-transition"),
    );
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
    if (expectCachedCalendar) {
      await expect(week.getByRole("button").first()).toBeEnabled();
      await expect(page.locator("main [role='status']")).toHaveCount(0);
    }
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await page.waitForFunction(
      () => !document.documentElement.matches(":active-view-transition"),
    );
  }

  await pageSlides("To-dos", "slide-from-end");
  await expect(page.getByRole("tabpanel")).toBeVisible();

  await pageSlides("Calendar", "slide-from-start", true);
  await expect(page).toHaveURL(/\/calendar$/);
});
