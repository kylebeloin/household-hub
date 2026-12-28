import type { Page } from "@playwright/test";

/** Seek the slowed snapshots and the card resize together before sampling paint. */
export async function seekTabSlide(page: Page) {
  const frame = await page.waitForFunction(() => {
    const animations = document.getAnimations();
    const resize = animations.find(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect
          .getKeyframes()
          .some((keyframe) => "height" in keyframe) &&
        !animation.effect.pseudoElement,
    );
    if (!resize) return false;
    for (const animation of animations) {
      const effect = animation.effect;
      if (
        effect instanceof KeyframeEffect &&
        (animation === resize ||
          effect.pseudoElement?.startsWith("::view-transition"))
      ) {
        const { duration } = effect.getTiming();
        if (typeof duration === "number" && duration > 0) {
          animation.currentTime = duration * 0.42;
        }
      }
    }
    return true;
  });
  await frame.dispose();
}
