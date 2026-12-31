const selector = ":active-view-transition";
const supported =
  typeof CSS !== "undefined" &&
  CSS.supports?.(`selector(${selector})`) === true;

/** Whether a view transition is running, so other animations can leave the change to it. */
export function isViewTransitionActive(): boolean {
  return supported && document.documentElement.matches(selector);
}
