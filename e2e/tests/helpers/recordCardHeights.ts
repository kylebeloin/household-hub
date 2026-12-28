import type { Locator } from "@playwright/test";

export async function recordCardHeights(card: Locator) {
  const recording = await card.evaluateHandle((element) => {
    const heights = [element.getBoundingClientRect().height];
    let frame = requestAnimationFrame(function sample() {
      heights.push(element.getBoundingClientRect().height);
      frame = requestAnimationFrame(sample);
    });
    return async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(function waitForRest() {
          const last = heights.slice(-6);
          if (
            last.length === 6 &&
            last[0] !== heights[0] &&
            last.every((height) => height === last[0])
          ) {
            resolve();
          } else {
            requestAnimationFrame(waitForRest);
          }
        });
      });
      cancelAnimationFrame(frame);
      return heights;
    };
  });
  return async () => {
    const heights = await recording.evaluate((stop) => stop());
    await recording.dispose();
    return heights;
  };
}
