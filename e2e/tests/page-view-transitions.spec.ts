import { expect, test, type Page } from "@playwright/test";
import { mockHousehold } from "./helpers/mockHousehold.js";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("the calendar underline slides from Month to Day without moving the labels", async ({
  page,
}) => {
  await mockHousehold(page);
  await page.goto("/calendar?view=month");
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
    expect.closeTo(before[2], 0),
    expect.closeTo(before[0], 0),
  ]);
  expect(await labelPositions()).toEqual(before);
});

test("expanding Day keeps the focused column and slides in two more days", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockHousehold(page);
  await page.goto("/calendar?view=day");
  const focusedColumn = page.getByRole("group", { name: /Thursday/ });
  const focusedDate = page
    .getByRole("navigation", { name: "Choose day" })
    .getByRole("button", { name: /Thursday/ });
  await expect(
    focusedColumn.getByRole("button", { name: /Dentist/ }),
  ).toBeVisible();
  const columnPosition = (scrollTop?: number) =>
    focusedColumn.evaluate((column, scrollTop) => {
      const bounds = column.getBoundingClientRect();
      const scrollport = column.parentElement?.parentElement;
      if (!scrollport) throw new Error("Missing timeline scrollport.");
      if (scrollTop !== undefined) scrollport.scrollTop = scrollTop;
      return {
        x: bounds.left - scrollport.getBoundingClientRect().left,
        width: bounds.width,
        scrollTop: scrollport.scrollTop,
      };
    }, scrollTop);
  const original = {
    column: await columnPosition(360),
    heading: await focusedDate.boundingBox(),
  };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  await page.getByRole("button", { name: "3 days", exact: true }).click();

  const motion = await page.waitForFunction(() => {
    const root = document.documentElement;
    const group = (name: string) => `::view-transition-group(${name})`;
    const animations = document
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation);
    const frames = (name: string) => {
      const effect = animations.find(
        ({ effect }) =>
          effect instanceof KeyframeEffect &&
          effect.pseudoElement === group(name),
      )?.effect;
      if (!(effect instanceof KeyframeEffect)) return [];
      return effect.getKeyframes().map((frame) => ({
        x: new DOMMatrix(String(frame.transform)).m41,
        width: parseFloat(String(frame.width)),
      }));
    };
    const column = frames("calendar-column-2026-05-14");
    const heading = frames("calendar-heading-2026-05-14");
    if (!column.length || !heading.length) return false;
    const columnName = "calendar-column-2026-05-14";
    const columnHeights = ["group", "old", "new"].map((part) =>
      parseFloat(
        getComputedStyle(root, `::view-transition-${part}(${columnName})`)
          .height,
      ),
    );
    return {
      column,
      heading,
      columnHeights,
      entering: animations
        .filter(
          ({ animationName }) => animationName === "calendar-day-from-end",
        )
        .map(({ effect }) =>
          effect instanceof KeyframeEffect ? effect.pseudoElement : null,
        )
        .sort(),
      oldSnapshots: ["root", "app-main", "calendar-timeline"].map(
        (name) =>
          getComputedStyle(root, `::view-transition-old(${name})`).display,
      ),
      timelineClip: getComputedStyle(
        root,
        "::view-transition-group-children(calendar-timeline)",
      ).overflow,
    };
  });
  const result = await motion.jsonValue();
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  const finalColumn = await columnPosition();
  const finalHeading = await focusedDate.boundingBox();
  const frame = (bounds: { x: number; width: number } | null) => {
    if (!bounds) throw new Error("Missing calendar transition bounds.");
    return {
      x: expect.closeTo(bounds.x, 0),
      width: expect.closeTo(bounds.width, 0),
    };
  };
  const columnHeight = await focusedColumn.evaluate(
    (column) => column.getBoundingClientRect().height,
  );
  expect(result).toEqual({
    column: [frame(original.column), frame(finalColumn)],
    heading: [frame(original.heading), frame(finalHeading)],
    columnHeights: Array.from({ length: 3 }, () =>
      expect.closeTo(columnHeight, 0),
    ),
    entering: ["15", "16"]
      .flatMap((day) =>
        ["heading", "column"].map(
          (part) => `::view-transition-group(calendar-${part}-2026-05-${day})`,
        ),
      )
      .sort(),
    oldSnapshots: ["none", "none", "none"],
    timelineClip: "clip",
  });
  expect(finalColumn.scrollTop).toBe(original.column.scrollTop);
});

test("expanding Day keeps the hours still when the all-day row appears", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockHousehold(page);
  // Grandma's all-day visit starts on the 13th, so only 3 days has an all-day row.
  await page.goto("/calendar?view=day&date=2026-05-12");
  const allDay = page.getByRole("list", { name: "All day" });
  const focusedColumn = page.getByRole("group", { name: /Tuesday/ });
  await expect(focusedColumn).toBeVisible();
  await expect(allDay).toHaveCount(0);
  const columnTop = () =>
    focusedColumn.evaluate((column) => column.getBoundingClientRect().top);
  await focusedColumn.evaluate((column) => {
    const scrollport = column.parentElement?.parentElement;
    if (!scrollport) throw new Error("Missing timeline scrollport.");
    scrollport.scrollTop = 200;
  });
  const before = await columnTop();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  await page.getByRole("button", { name: "3 days", exact: true }).click();

  const rows = await page.waitForFunction(() => {
    const effect = document
      .getAnimations()
      .map(({ effect }) => effect)
      .find(
        (effect) =>
          effect instanceof KeyframeEffect &&
          effect.pseudoElement ===
            "::view-transition-group(calendar-column-2026-05-12)",
      );
    if (!(effect instanceof KeyframeEffect)) return false;
    return effect
      .getKeyframes()
      .map((frame) => new DOMMatrix(String(frame.transform)).m42);
  });
  const columnRows = await rows.jsonValue();
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });

  if (!columnRows) throw new Error("Missing column transition.");
  expect(columnRows).toEqual([columnRows[0], columnRows[0]]);
  await expect(allDay).toBeVisible();
  // All-day chips never wrap, even in narrow columns.
  const titleLines = await allDay
    .getByRole("button", { name: /Grandma visiting/ })
    .evaluate((chip) => {
      const title = chip.querySelector("span span");
      if (!title) throw new Error("Missing all-day chip title.");
      return (
        title.getBoundingClientRect().height /
        parseFloat(getComputedStyle(title).lineHeight)
      );
    });
  expect(titleLines).toBeCloseTo(1, 0);
  expect(await columnTop()).toBeCloseTo(before, 0);
});

test("main pages slide in the direction of tab navigation", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/calendar");
  const timeline = page
    .getByRole("main")
    .getByRole("group", { name: /^\w+day, \w+ \d+$/ });
  await expect(timeline).toBeVisible();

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
      await expect(timeline).toBeVisible();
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
