/** Reads the shared timing for JS-driven spatial animations (zero for reduced motion). */
export function readSpatialMotion(element: HTMLElement) {
  const style = getComputedStyle(element);
  const duration = style.getPropertyValue("--duration-motion-spatial").trim();
  return {
    duration: duration.endsWith("ms")
      ? parseFloat(duration)
      : parseFloat(duration) * 1000 || 0,
    easing: style.getPropertyValue("--ease-motion-out").trim() || "ease-out",
  };
}
