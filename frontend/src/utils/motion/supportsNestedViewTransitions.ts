/** Keep in step with the matching CSS @supports rules. */
export const supportsNestedViewTransitions =
  typeof CSS !== "undefined" &&
  CSS.supports?.("view-transition-group", "contain") === true;
